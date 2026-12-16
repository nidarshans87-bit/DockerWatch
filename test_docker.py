import docker

try:
    client = docker.from_env()
    client.ping()

    print("Docker connected successfully!")
    print("=" * 40)

    containers = client.containers.list(all=True)

    for container in containers:
        print("Name:", container.name)
        print("Status:", container.status)
        print("Image:", container.image.tags)
        print("-" * 40)

except Exception as e:
    print("Connection failed:", e)