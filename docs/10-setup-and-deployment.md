# 10. Setup and deployment

[Back to all documents](../README.md#documentation)

## 10.1 Run it on your computer

You need Python 3.12 and Node.js 22. Run every command from the main folder.

```bash
pip install -r requirements.txt

cd frontend
npm install
npm run build
cd ..

python -m uvicorn backend.main:app --port 8000
```

Open http://127.0.0.1:8000

Build the frontend **before** you start the server. If the page says "Not Found", stop the server, build, and start it again.

## 10.2 Run it with Docker

```bash
docker build -t dream-warehouse .
docker run -p 8000:8000 dream-warehouse
```

## 10.3 Work on the frontend

Start the server on port 8000, then in a second terminal:

```bash
cd frontend
npm run dev
```

Changes appear at once at http://localhost:5173. API calls go to port 8000.

## 10.4 Run the tests

| Command | Checks | Needs the server |
| --- | --- | --- |
| `python -m tests.test_warehouse` | Simulator rules over 40,000 steps | No |
| `python -m tests.test_contract` | Model format, repeatability, limits | No |
| `python -m tests.test_api` | All endpoints and scenarios | Yes |

For the live site: `python -m tests.test_api https://your-app-url`

## 10.5 Put it online

Any host that can build a `Dockerfile` works.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Type | Docker |
| Port | Read from the `PORT` variable, otherwise 8000 |
| Health check path | `/health` |
| Memory | 512 MB is enough |
| Processes | Exactly one, because runs are kept in memory |

**After deployment**

- [ ] The page opens on a phone
- [ ] `/health` shows `onnx-v1`
- [ ] The API test passes with the live address
- [ ] Busy crossing reaches the goal in 20 moves
- [ ] The live address is in the README and in the [requirement status](08-requirement-status.md)

## 10.6 Problems and solutions

| Problem | Solution |
| --- | --- |
| "Not Found" instead of the page | Build the frontend, then restart the server |
| "This run is no longer on the server" | The server restarted. Press Reset |
| The first visit takes long | Free hosts can put unused apps to sleep. Open the page a few minutes early |
| Every move is slow | The host gives too little CPU. Use a larger plan |
| Red "Stand-in model" banner | The wrong `world_model/` folder is installed |
