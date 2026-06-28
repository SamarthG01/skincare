import psycopg

try:
    print("Connecting to postgres...")
    # Connect to the default 'postgres' database to issue the CREATE DATABASE command
    conn = psycopg.connect("dbname=postgres user=postgres password=Shahtarang host=localhost port=5433", autocommit=True)
    print("Connected! Creating database...")
    
    # Try to create the database, ignoring if it already exists
    try:
        conn.execute("CREATE DATABASE skindisease;")
        print("Database 'skindisease' created successfully!")
    except psycopg.errors.DuplicateDatabase:
        print("Database 'skindisease' already exists.")
        
    conn.close()
except Exception as e:
    print(f"Error: {e}")
