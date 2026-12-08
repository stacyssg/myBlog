1. Created a docker in bash and loaded postgreSQL in it, creating a table.
2. Created a virtual environment venv using FastAPI
3. Create a main.py file that loads your connection string, queries the posts table you created earlier, and serves the results as JSON
4. Run Server: python -m uvicorn main:app --reload
5. Activate venv: source venv/bin/activate
6. Run port: python3 -m http.server 3000
