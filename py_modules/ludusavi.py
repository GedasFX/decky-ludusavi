import asyncio
import os
import re
import subprocess
import json
import decky  # type: ignore


class Ludusavi:
    bin_path: list[str] | None = None
    version: str | None = None
    config_path: str | None = None

    _env: dict[str, str]

    def __init__(self, bin_paths: list[str]):
        self._set_env()
        self._bin_paths = bin_paths
        self.find_binary()

    def find_binary(self):
        for path in self._bin_paths:
            if self._try_initialize(*path.split(" ")):
                break

        decky.logger.info("Using Binary: %s", self.bin_path)

    async def backup_game_async(self, game_name: str):
        return await self._run_command(
            ["backup", "--force", game_name],
            "backup_game_complete",
        )

    async def restore_game_async(
        self,
        game_name: str,
        backup_id: str,
        preview: bool = False,
    ):
        cmd = ["restore", "--backup", backup_id, game_name]
        if preview:
            cmd.append("--preview")
        else:
            cmd.append("--force")

        return await self._run_command(
            cmd,
            "restore_game_complete",
        )

    async def sync_game_cloud_state_async(
        self,
        game_name: str,
        direction: str = "download",
        preview: bool = False,
    ):
        if not (direction == "upload" or direction == "download"):
            raise ValueError("Invalid direction. Use 'upload' or 'download'.")

        cmd = ["cloud", direction, game_name]
        if preview:
            cmd.append("--preview")
        else:
            cmd.append("--force")

        return await self._run_command(
            cmd,
            "sync_game_cloud_state_complete",
        )

    async def get_game_backups(self, game_name: str):
        return await self._run_command(
            ["backups", game_name],
        )

    async def get_all_backups(self):
        return await self._run_command(
            ["backups"],
        )

    async def get_config(self):
        return await self._run_command(
            ["config", "show"],
        )

    async def set_retention(self, full: int, differential: int):
        # Ludusavi doesn't check these when it reads its config.
        if full not in range(1, 256) or differential not in range(0, 256):
            raise ValueError("Keep 1 to 255 full and 0 to 255 differential backups.")
        if not self.config_path:
            raise Exception("Ludusavi's config file wasn't found.")

        expected = await self.get_config()
        expected["backup"]["retention"].update(full=full, differential=differential)

        with open(self.config_path, encoding="utf-8", newline="") as f:
            original = f.read()

        try:
            self._write_config(self._edit_retention(original, full, differential))
            if await self.get_config() != expected:
                raise Exception("Another setting changed too.")
        except Exception as e:
            self._write_config(original)
            raise Exception("Couldn't change Ludusavi's config file. Change it in Ludusavi instead.") from e

    def _write_config(self, text: str):
        with open(self.config_path, "w", encoding="utf-8", newline="") as f:
            f.write(text)

    @staticmethod
    def _edit_retention(text: str, full: int, differential: int) -> str:
        # Ludusavi has no command to change its config, and rewriting the whole file could lose what the user put there.
        if not re.search(r"^backup:$", text, re.M):
            text = f"{text.rstrip()}\nbackup:\n"
        if not re.search(r"^  retention:$", text, re.M):
            text = re.sub(r"^backup:$", "backup:\n  retention:", text, count=1, flags=re.M)

        for key, value in (("differential", differential), ("full", full)):
            line = rf"(^  retention:(?:\n    .*)*?\n    {key}: *)\S+"
            text, found = re.subn(line, rf"\g<1>{value}", text, count=1, flags=re.M)
            if not found:
                text = re.sub(r"^  retention:$", f"  retention:\n    {key}: {value}", text, count=1, flags=re.M)

        return text
    
    async def get_normalized_game_name(self, game_name: str):
        return await self._run_command(
            ["find", "--normalized", game_name],
        )

    async def get_game_name_by_app_id(self, app_id: str):
        return await self._run_command(
            ["find", "--steam-id", app_id],
        )

    async def update_manifest_async(self):
        return await self._run_command(
            ["manifest", "update", "--force"],
            "update_manifest_complete",
            api_mode=False,
        )

    async def _run_command(
        self, cmd: list[str], event: str | None = None, api_mode: bool = True
    ):
        try:
            if not self.bin_path:
                raise Exception("Ludusavi binary not found")

            cmd = [*self.bin_path, *cmd]
            if api_mode:
                cmd.append("--api")

            decky.logger.info("Running command: %s", subprocess.list2cmdline(cmd))

            process = await asyncio.create_subprocess_exec(
                *cmd,
                env=self._env,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            stdout, _ = await process.communicate()

            result_str = stdout.decode()
            decky.logger.info(result_str)

            if api_mode:
                result_str = self._parse_api_output(result_str)
            elif process.returncode != 0:
                raise Exception(result_str.strip() or "Ludusavi stopped without an answer.")

            if event:
                await decky.emit(event, result_str)

            return result_str

        except Exception as e:
            if not event:
                raise

            decky.logger.error(e)
            await decky.emit(event, {"errors": {"pluginError": str(e)}})

    def _parse_api_output(self, output: str):
        try:
            return json.loads(output[: output.rindex("}") + 1])
        except ValueError:
            # Ludusavi reports some failures as plain text, even with --api.
            raise Exception(output.strip() or "Ludusavi stopped without an answer.") from None

    def _set_env(self):
        # Fix env for flatpak support.
        self._env = os.environ.copy()

        if "XDG_RUNTIME_DIR" not in self._env:
            self._env["XDG_RUNTIME_DIR"] = "/run/user/1000"
        if "LD_LIBRARY_PATH" in self._env:
            del self._env["LD_LIBRARY_PATH"]

        decky.logger.debug("Using Environment: %s", self._env)

    def _try_initialize(self, *bin_path: str) -> bool:
        try:
            decky.logger.debug("Trying binary: %s", bin_path)
            output = subprocess.check_output(
                [*bin_path, "--version"],
                env=self._env,
                stderr=subprocess.STDOUT,
                text=True,
                timeout=10,
            )

            decky.logger.debug("Command Output: %s", output)

            self.bin_path = bin_path
            self.config_path = self._find_config_path()
            self.version = output

            return True
        except (OSError, subprocess.TimeoutExpired) as e:
            decky.logger.error(e)
            return False
        except subprocess.CalledProcessError as e:
            decky.logger.error(e)
            decky.logger.error(e.output)
            return False

    def _find_config_path(self) -> str | None:
        try:
            output = subprocess.check_output(
                [*self.bin_path, "config", "path"],
                env=self._env,
                text=True,
                timeout=10,
            )

            return output.strip() or None
        except (OSError, subprocess.SubprocessError) as e:
            # Should never happen, but in case it does, do not block initialization.
            decky.logger.error(e)
            return None

    async def install(self):
        try:
            process = await asyncio.create_subprocess_exec(
                *[
                    "flatpak",
                    "install",
                    "--or-update",
                    "-u",
                    "-y",
                    "--app",
                    "com.github.mtkennerly.ludusavi",
                    "--noninteractive",
                ],
                env=self._env,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            stdout, _ = await process.communicate()
            decky.logger.info("Ludusavi Update Result: %s", stdout.decode())

            if process.returncode != 0:
                await decky.emit(
                    "install_ludusavi_complete",
                    {"errors": {"pluginError": "Failed to install Ludusavi."}},
                )
                return

            await asyncio.to_thread(self.find_binary)

            if not self.bin_path:
                await decky.emit(
                    "install_ludusavi_complete",
                    {"errors": {"pluginError": "Ludusavi was installed, but it won't start. Check the plugin logs."}},
                )
                return

            await decky.emit("install_ludusavi_complete", {"result": "ok"})
        except Exception as e:
            decky.logger.error(e)
            await decky.emit("install_ludusavi_complete", {"errors": {"pluginError": str(e)}})
