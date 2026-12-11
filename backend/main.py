import os
import secrets
from datetime import datetime
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Security, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader
import psycopg
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row
from pydantic import BaseModel

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
ADMIN_API_KEY = os.getenv("ADMIN_API_KEY")

app = FastAPI(title="Learning Log Blog API")

# Allow your local frontend to make requests to this API, allows access to ports
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

# Tells FastAPI & Swagger UI to look for an "X-API-Key" HTTP header
api_key_header = APIKeyHeader(name="X-API-Key")

def verify_admin_key(api_key: str = Security(api_key_header)):
    if not ADMIN_API_KEY or not secrets.compare_digest(api_key, ADMIN_API_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key",
        )

# Pydantic models
class PostCreate(BaseModel):
    title: str
    slug: str
    content_markdown: str
    published: bool = True

class PostSummary(BaseModel):
    id: int
    title: str
    slug: str
    created_at: datetime

class PostDetail(PostSummary):
    content_markdown: str
    published: bool
 

def get_db_connection():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)

@app.get("/api/posts", response_model=list[PostSummary])
def list_posts():
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, slug, created_at
                FROM posts
                WHERE published = TRUE
                ORDER BY created_at DESC;
                """
            )
            return cur.fetchall()

@app.get(
    "/api/admin/posts",
    response_model=list[PostDetail],
    dependencies=[Depends(verify_admin_key)],
)
def list_all_posts():
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, slug, content_markdown, published, created_at
                FROM posts
                ORDER BY created_at DESC;
                """
            )
            return cur.fetchall()

@app.get("/api/admin/posts/{slug}", response_model=PostDetail)
def get_admin_post(slug: str, _=Depends(verify_admin_key)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, slug, content_markdown, published, created_at
                FROM posts
                WHERE slug = %s;
                """,
                (slug,),
            )
            post = cur.fetchone()

    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post

@app.get("/api/posts/{slug}", response_model=PostDetail)
def get_post(slug: str):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, slug, content_markdown, published, created_at
                FROM posts
                WHERE slug = %s AND published = TRUE;
                """,
                (slug,),
            )
            post = cur.fetchone()

    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post

@app.post(
    "/api/posts",
    response_model=PostDetail,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_admin_key)],
)
def create_post(post: PostCreate):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO posts (title, slug, content_markdown, published)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id, title, slug, content_markdown, published, created_at;
                    """,
                    (post.title, post.slug, post.content_markdown, post.published),
                )
                return cur.fetchone()
    except UniqueViolation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A post with this slug already exists",
        )
@app.put(
        "/api/posts/{slug}",
        response_model=PostDetail,
        dependencies=[Depends(verify_admin_key)],
    )
def update_post(slug: str, post: PostCreate):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE posts
                    SET title = %s,
                        slug = %s,
                        content_markdown = %s,
                        published = %s
                    WHERE slug = %s
                    RETURNING id, title, slug, content_markdown, published, created_at;
                    """,
                    (post.title, post.slug, post.content_markdown, post.published, slug),
                )
                updated = cur.fetchone()

        if not updated:
            raise HTTPException(status_code=404, detail="Post not found")
        return updated
    except UniqueViolation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A post with this slug already exists",
        )

@app.delete(
        "/api/posts/{slug}", 
        status_code=status.HTTP_204_NO_CONTENT,
        dependencies=[Depends(verify_admin_key)],
    )
def delete_post(slug:str):
    with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    DELETE FROM posts WHERE slug = %s;
                    """,
                    (slug,),
                )
                if cur.rowcount == 0:
                    raise HTTPException(status_code=404, detail="Post not found")
    return 