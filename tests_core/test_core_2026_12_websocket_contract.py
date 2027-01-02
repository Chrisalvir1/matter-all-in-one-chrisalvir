"""Confirm that Matter All-in-One's HA websocket commands still exist in Core."""

from os import environ
from pathlib import Path

import homeassistant.core
from homeassistant import const
from homeassistant.components.websocket_api import commands


REPO_ROOT = Path(__file__).parents[1]
CLIENT_SOURCE = REPO_ROOT / "matter-all-in-one-addon" / "src" / "homeAssistant.ts"


def test_exact_core_target():
    installed = f"{const.MAJOR_VERSION}.{const.MINOR_VERSION}.{const.PATCH_VERSION}"
    assert installed in {"2026.12.2", "2026.12.4"}
    assert installed == environ.get("MAIOC_TEST_CORE_VERSION", installed)


def test_client_commands_are_registered_by_core():
    handlers = (
        commands.handle_get_states,
        commands.handle_get_config,
        commands.handle_call_service,
        commands.handle_subscribe_events,
        commands.handle_unsubscribe_events,
    )
    registered = {handler._ws_command for handler in handlers}
    source = CLIENT_SOURCE.read_text(encoding="utf-8")
    for command in ("get_states", "get_config", "call_service", "subscribe_events", "unsubscribe_events"):
        assert command in registered
        assert f'"{command}"' in source
