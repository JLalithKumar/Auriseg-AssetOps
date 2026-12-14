# Phase 13 | Follow a maintenance request

[Download the captioned MP4](demo/AssetOps-Demo.mp4) · [Browse screenshots](screenshots/) · [Run the application](../README.md)

The silent walkthrough uses 45 timed browser captures from a live local run. The final slide formats the PostgreSQL results for the same request. Captions and highlights identify each action. The pauses allow reading time, so the video runs longer than the database timestamps suggest.

| Time | What to look for |
| --- | --- |
| 00:04 | Diya registers, finds laptop AO-1001, checks required fields and submits a high-priority request. |
| 00:31 | The administrator filters the queue and assigns ticket #50 to Karthik. |
| 00:48 | Karthik starts work, adds a progress note and records the repair. |
| 01:12 | The administrator verifies the fix and closes the ticket. |
| 01:19 | Diya checks the completed timeline. |
| 01:27 | The database shows six events and a completed assignment. |

## Try it yourself

Follow the README setup and repeat the actions above using a fresh employee account. Write down the new ticket number. The recording used temporary data that was cleaned up after capture. In your local PostgreSQL client, replace 50 with your ticket number and run this read-only query.

```sql
SELECT h.id, h.old_status, h.new_status, u.name, h.created_at
FROM ticket_history h
JOIN users u ON u.id = h.changed_by
WHERE h.ticket_id = 50
ORDER BY h.id;
```

The join identifies the person responsible for each event. Ordering by event ID distinguishes updates that appear in the same second. The final slide displays UTC. Add five hours and thirty minutes to compare with Indian Standard Time.

Why six events for five statuses? A progress note keeps the ticket in IN_PROGRESS while adding a history row. A reassignment can add another entry. Check both the actor and the status when comparing your results with the [database guide](DATABASE.md).

## Check the video

From the repository root with FFmpeg installed, run these commands in PowerShell.

```powershell
ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size docs/demo/AssetOps-Demo.mp4
ffmpeg -v error -i docs/demo/AssetOps-Demo.mp4 -f null -
```

The first command reports the codec, dimensions, length and file size. The second decodes the entire file and discards the output. A successful exit with no errors checks decoding. Review the frames visually as well to confirm that captions are legible and passwords remain masked.
