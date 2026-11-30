import logging
from typing import Dict, List
from fastapi import WebSocket

logger = logging.getLogger("uvicorn.error")

class ConnectionManager:
    def __init__(self):
        # Maps session_id -> list of active WebSocket connections
        self.active_rooms: Dict[str, List[Dict]] = {}

    async def connect(self, websocket: WebSocket, session_id: str, user_id: str, role: str):
        await websocket.accept()
        if session_id not in self.active_rooms:
            self.active_rooms[session_id] = []
        self.active_rooms[session_id].append({
            "ws": websocket,
            "user_id": user_id,
            "role": role
        })
        logger.info(f"WebSocket joined: user {user_id} ({role}) in session {session_id}. Room count: {len(self.active_rooms[session_id])}")

        # Broadcast participant-joined event to others in room
        await self.broadcast_to_room(
            session_id,
            {
                "type": "participant-joined",
                "user_id": user_id,
                "role": role,
                "participants_count": len(self.active_rooms[session_id])
            },
            exclude_ws=websocket
        )

    def disconnect(self, websocket: WebSocket, session_id: str):
        if session_id in self.active_rooms:
            self.active_rooms[session_id] = [
                c for c in self.active_rooms[session_id] if c["ws"] != websocket
            ]
            if not self.active_rooms[session_id]:
                del self.active_rooms[session_id]
            logger.info(f"WebSocket disconnected from session {session_id}")

    async def broadcast_to_room(self, session_id: str, message: dict, exclude_ws: WebSocket = None):
        if session_id not in self.active_rooms:
            return
        for client in self.active_rooms[session_id]:
            if client["ws"] != exclude_ws:
                try:
                    await client["ws"].send_json(message)
                except Exception as e:
                    logger.warning(f"Error sending message to ws client: {e}")

    async def send_to_role(self, session_id: str, role: str, message: dict):
        """Sends message strictly to participants of a specific role (e.g. mentor only)."""
        if session_id not in self.active_rooms:
            return
        for client in self.active_rooms[session_id]:
            if client["role"] == role:
                try:
                    await client["ws"].send_json(message)
                except Exception as e:
                    logger.warning(f"Error sending role-restricted ws message: {e}")

ws_manager = ConnectionManager()
