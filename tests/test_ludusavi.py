import asyncio
from pathlib import Path
import subprocess
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch


sys.modules["decky"] = SimpleNamespace(logger=Mock())
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))

from ludusavi import Ludusavi


class LudusaviInitializationTest(unittest.IsolatedAsyncioTestCase):
    async def test_retries_after_a_temporary_flatpak_probe_failure(self):
        flatpak_error = subprocess.CalledProcessError(
            1,
            ["flatpak", "run", "com.github.mtkennerly.ludusavi", "--version"],
            output="error: Unable to allocate instance id",
        )

        with patch(
            "ludusavi.subprocess.check_output",
            side_effect=[
                flatpak_error,
                FileNotFoundError(),
                FileNotFoundError(),
                "ludusavi 0.31.0",
            ],
        ), patch("ludusavi.asyncio.sleep", new_callable=AsyncMock) as sleep:
            ludusavi = Ludusavi(
                [
                    "flatpak run com.github.mtkennerly.ludusavi",
                    "ludusavi",
                    "ludusavi.exe",
                ]
            )

            initialized = await ludusavi.ensure_initialized(
                retries=1, retry_delay=0
            )

        self.assertTrue(initialized)
        self.assertEqual(
            ("flatpak", "run", "com.github.mtkennerly.ludusavi"),
            ludusavi.bin_path,
        )
        self.assertEqual("ludusavi 0.31.0", ludusavi.version)
        sleep.assert_awaited_once_with(0)

    async def test_command_retries_initialization_before_failing(self):
        flatpak_error = subprocess.CalledProcessError(
            1,
            ["flatpak", "run", "com.github.mtkennerly.ludusavi", "--version"],
            output="error: Unable to allocate instance id",
        )
        process = SimpleNamespace(
            communicate=AsyncMock(return_value=(b"backup complete", None))
        )

        with patch(
            "ludusavi.subprocess.check_output",
            side_effect=[
                flatpak_error,
                FileNotFoundError(),
                FileNotFoundError(),
                "ludusavi 0.31.0",
            ],
        ), patch("ludusavi.asyncio.sleep", new_callable=AsyncMock), patch(
            "ludusavi.asyncio.create_subprocess_exec",
            new_callable=AsyncMock,
            return_value=process,
        ) as create_process:
            ludusavi = Ludusavi(
                [
                    "flatpak run com.github.mtkennerly.ludusavi",
                    "ludusavi",
                    "ludusavi.exe",
                ]
            )

            result = await ludusavi._run_command(["backup"], api_mode=False)

        self.assertEqual("backup complete", result)
        create_process.assert_awaited_once_with(
            "flatpak",
            "run",
            "com.github.mtkennerly.ludusavi",
            "backup",
            env=ludusavi._env,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
