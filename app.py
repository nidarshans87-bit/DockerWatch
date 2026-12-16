
from flask import Flask, render_template, jsonify, request
import docker

app = Flask(__name__)
client = docker.from_env()


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/containers")
def containers():
    data = []

    try:
        for c in client.containers.list(all=True):
            c.reload()

            state = c.attrs["State"]
            health = state.get("Health", {}).get(
                "Status", "Not configured"
            )

            cpu = 0
            memory = 0
            memory_percent = 0

            if c.status == "running":
                try:
                    stats = c.stats(stream=False)

                    current = stats["cpu_stats"]
                    previous = stats["precpu_stats"]

                    cpu_delta = (
                        current["cpu_usage"]["total_usage"]
                        - previous["cpu_usage"]["total_usage"]
                    )

                    system_delta = (
                        current.get("system_cpu_usage", 0)
                        - previous.get("system_cpu_usage", 0)
                    )

                    cores = current.get("online_cpus", 1)

                    if system_delta > 0 and cpu_delta > 0:
                        cpu = cpu_delta / system_delta * cores * 100

                    mem = stats["memory_stats"]
                    usage = mem.get("usage", 0)
                    limit = mem.get("limit", 0)

                    memory = usage / (1024 * 1024)

                    if limit > 0:
                        memory_percent = usage / limit * 100

                except Exception:
                    cpu = None
                    memory = None
                    memory_percent = None

            data.append({
                "id": c.short_id,
                "name": c.name,
                "image": c.image.tags[0] if c.image.tags else "Unknown",
                "status": c.status,
                "health": health,
                "cpu": round(cpu, 2) if cpu is not None else None,
                "memory": round(memory, 2) if memory is not None else None,
                "memory_percent": round(memory_percent, 2)
                    if memory_percent is not None else None
            })

        return jsonify(data)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/container/<cid>/<action>", methods=["POST"])
def manage(cid, action):
    try:
        c = client.containers.get(cid)

        if not c.name.startswith("watch-"):
            return jsonify({
                "error": "Only DockerWatch test containers can be controlled"
            }), 403

        if action == "start":
            c.start()
        elif action == "stop":
            c.stop()
        elif action == "restart":
            c.restart()
        else:
            return jsonify({"error": "Invalid action"}), 400

        return jsonify({"message": f"{c.name}: {action} successful"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/logs/<cid>")
def logs(cid):
    try:
        c = client.containers.get(cid)
        return jsonify({
            "logs": c.logs(tail=100).decode("utf-8", errors="replace")
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500
@app.route("/api/alerts")
def alerts():
    from pathlib import Path

    path = Path(__file__).with_name("alerts.log")

    if path.exists():
        lines = path.read_text(
            encoding="utf-8"
        ).splitlines()

        return jsonify(lines[-20:][::-1])

    return jsonify([])

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=False)
