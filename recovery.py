
import docker
import time
from datetime import datetime
from pathlib import Path

client = docker.from_env()
alert_file = Path(__file__).with_name("alerts.log")

last_restart = 0
attempts = 0

print("DockerWatch Self-Healing Service Started")

while True:
    try:
        container = client.containers.get("watch-health")
        container.reload()

        health = container.attrs["State"].get(
            "Health", {}
        ).get("Status", "Not configured")

        print(
            datetime.now().strftime("%H:%M:%S"),
            "|", container.name,
            "|", container.status,
            "|", health,
            flush=True
        )

        if container.status == "running" and health == "unhealthy":

            if attempts < 3 and time.time() - last_restart >= 60:

                print("ALERT: Unhealthy container detected!")
                print("Automatically restarting container...")

                attempts += 1
                last_restart = time.time()

                container.restart(timeout=5)

                message = (
                    f"{datetime.now()} | "
                    f"{container.name} | "
                    "Automatic restart completed"
                )

                with alert_file.open("a", encoding="utf-8") as file:
                    file.write(message + "\n")

                print(message)

        elif health == "healthy":
            attempts = 0

    except Exception as e:
        print("Error:", e)

    time.sleep(5)
