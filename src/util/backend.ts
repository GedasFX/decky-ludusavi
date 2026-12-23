import { addEventListener, call, removeEventListener } from "@decky/api";
import { GameInfo, PersistentState, GameNameFindResult } from "./state";

export const getLudusaviVersion = () => call<[], { bin_path?: string; version: string | null }>("get_ludusavi_version");
export const installLudusavi = () =>
  asyncHandler<{ errors?: { pluginError: string } }>(() => call("install_ludusavi"), "install_ludusavi_complete");

export const backup = (gameName: string) =>
  asyncHandler<LudusaviBackupResponse>(() => call("backup_game", gameName), "backup_game_complete");
export const restore = (gameName: string, backupId: string) =>
  asyncHandler<LudusaviBackupResponse>(
    () => call("restore_game", gameName, backupId, false),
    "restore_game_complete"
  );
export const restorePreview = (gameName: string, backupId: string) =>
  asyncHandler<LudusaviBackupResponse>(() => call("restore_game", gameName, backupId, true), "restore_game_complete");

export const getGameBackups = (gameName: string) =>
  call<[string], LudusaviBackupListResponse>("get_game_backups", gameName);
export const getAllBackups = () => call<[], LudusaviBackupListResponse>("get_all_backups");

export const getGameCloudState = (gameName: string) =>
  asyncHandler<LudusaviCloudResponse>(
    () => call("sync_game_cloud_state", gameName, "download", true),
    "sync_game_cloud_state_complete"
  );
export const syncGameCloudState = (gameName: string, direction: "upload" | "download") =>
  asyncHandler<LudusaviCloudResponse>(
    () => call("sync_game_cloud_state", gameName, direction, false),
    "sync_game_cloud_state_complete"
  );

export const getLudusaviConfig = () => call<[], LudusaviConfig>("get_ludusavi_config");
export const setLudusaviRetention = ({ full, differential }: LudusaviRetention) =>
  call<[number, number], void>("set_ludusavi_retention", full, differential);

export const getConfig = <T>(key: keyof PersistentState) => call<[string], T>("get_config", key);
export const setConfig = <T>(key: keyof PersistentState, value: T) => call<[string, T]>("set_config", key, value);
export const getGameConfig = (key: string) => call<[string], GameInfo>("get_game_config", key);
export const setGameConfig = (key: string, value: GameInfo) => call<[string, GameInfo]>("set_game_config", key, value);

export const getPluginLogs = () => call<[], string[]>("get_plugin_logs");

export const getGameNameFromManifest = (appId: string) =>
  call<[string], GameNameFindResult>("get_game_name_by_appid_from_manifest", appId);
export const getNormalizedGameName = (gameName: string) =>
  call<[string], GameNameFindResult>("get_normalized_game_name", gameName);

export const updateManifest = () =>
  asyncHandler<{ errors?: { pluginError: string } }>(() => call("update_manifest"), "update_manifest_complete");

export const log = (message: string, level: "debug" | "info" | "warn" | "error" = "info") =>
  call<[string, "info" | "warn" | "error" | "debug"], void>("log", message, level);

const asyncHandler = <TResult>(func: () => Promise<void>, event: string) => {
  return new Promise<TResult>((resolve, reject) => {
    const listener = (r: TResult) => {
      removeEventListener(event, listener);
      resolve(r);
    };

    addEventListener(event, listener);

    func().catch((error) => {
      removeEventListener(event, listener);
      reject(error);
    });
  });
};
