import os
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
import psycopg
from psycopg.rows import dict_row
from pydantic import BaseModel

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")

app = FastAPI(title="Learning Log Blog API")

# Pydantic model defines the exact JSON shape returned to clients
class PostSummary(BaseModel):
    id: int
    title: str
    slug: str
    created_at: datetime

class PostDetail(PostSummary):
    content_markdown: str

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

@app.get("/api/posts/{slug}", response_model=PostDetail)
def get_post(slug: str):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            # Always use %s placeholders to prevent SQL injection
            cur.execute(
                """
                SELECT id, title, slug, content_markdown, created_at
                FROM posts
                WHERE slug = %s AND published = TRUE;
                """,
                (slug,),
            )
            post = cur.fetchone()

    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post