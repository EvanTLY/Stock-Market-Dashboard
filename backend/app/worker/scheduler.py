"""Background scheduler for periodic ETL jobs."""

import asyncio
from datetime import datetime
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from app.worker.etl import incremental_update
from app.core.config import settings


scheduler = AsyncIOScheduler()


def start_scheduler():
    """Start the background scheduler."""
    # Run incremental ETL at market close (4:00 PM ET = 20:00 UTC)
    scheduler.add_job(
        run_incremental_etl,
        trigger=CronTrigger(hour=20, minute=0, timezone="UTC"),
        id="daily_incremental_etl",
        name="Daily Incremental ETL",
        replace_existing=True,
    )

    # Also run every hour during market hours as backup (9:30 AM - 4 PM ET = 13:30 - 20:00 UTC)
    scheduler.add_job(
        run_incremental_etl,
        trigger=CronTrigger(hour="13-20", minute=30, timezone="UTC"),
        id="hourly_market_hours_etl",
        name="Hourly Market Hours ETL",
        replace_existing=True,
    )

    scheduler.start()
    print("[scheduler] Started: daily at 20:00 UTC, hourly during market hours")


async def run_incremental_etl():
    """Run incremental ETL job."""
    print(f"[scheduler] Running incremental ETL at {datetime.utcnow().isoformat()}Z")
    try:
        await incremental_update()
        print("[scheduler] Incremental ETL completed")
    except Exception as e:
        print(f"[scheduler] Incremental ETL failed: {e}")


def shutdown_scheduler():
    """Stop the scheduler."""
    scheduler.shutdown()
    print("[scheduler] Stopped")