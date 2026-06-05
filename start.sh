#!/bin/bash
cd /Users/lowndes/Code/geburtstage-wolfgang
source venv/bin/activate
set -a; source .env; set +a

HOUR=$(date +%H)
if [ "$HOUR" == "19" ]; then
    python3 birthdays_wolfgang.py evening
else
    python3 birthdays_wolfgang.py daytime
fi
