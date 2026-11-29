"""Mark the WP21 foundation revision without creating domain tables."""

revision = "0001_foundation"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Schema ownership belongs to bootstrap; Alembic tracks this marker in that schema.
    pass


def downgrade() -> None:
    # No domain data or schema is dropped by this marker.
    pass
