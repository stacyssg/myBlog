1. Created a docker in bash and loaded postgreSQL in it, creating a table.
2. Created a virtual environment venv using FastAPI
3. Create a main.py file that loads your connection string, queries the posts table you created earlier, and serves the results as JSON
4. Run Server: python -m uvicorn main:app --reload
5. Activate venv: source venv/bin/activate
6. Run port: python3 -m http.server 3000

Database
sudo docker exec -it blog-postgres psql -U blog_admin -d blog_dev
Quick commands once you see blog_dev=#:

    \dt — List all tables in your database.

    SELECT id, title, slug, published FROM posts; — View all your saved blog posts.

    DELETE FROM posts WHERE id = 2; — Delete a test post by its ID.

    \q — Exit psql and return to your Linux terminal.