import os
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

# prepare_threshold=None keeps it compatible with Supabase's pooler.
pool = ConnectionPool(os.environ["DATABASE_URL"], min_size=1, max_size=5, open=False,
                      kwargs={"row_factory": dict_row, "prepare_threshold": None})

def q(sql, args=(), one=False):
    """Run one statement in its own transaction (committed on success)."""
    with pool.connection() as conn:
        cur = conn.execute(sql, args)
        if cur.description is None:
            return None
        return cur.fetchone() if one else cur.fetchall()
