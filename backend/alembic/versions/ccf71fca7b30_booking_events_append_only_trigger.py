"""booking_events append-only trigger

Revision ID: ccf71fca7b30
Revises: 31530816a44f
Create Date: 2026-11-26 18:44:36.680446

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ccf71fca7b30'
down_revision: Union[str, Sequence[str], None] = '31530816a44f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("""
    CREATE FUNCTION booking_events_immutable() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'booking_events is append-only: % is not allowed', TG_OP;
    END;
    $$ LANGUAGE plpgsql;
    """)
    op.execute("""
    CREATE TRIGGER trg_booking_events_immutable
    BEFORE UPDATE OR DELETE ON booking_events
    FOR EACH ROW EXECUTE FUNCTION booking_events_immutable();
    """)


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DROP TRIGGER IF EXISTS trg_booking_events_immutable ON booking_events")
    op.execute("DROP FUNCTION IF EXISTS booking_events_immutable()")
