import { DialogButton, Focusable, PanelSection, PanelSectionRow, showModal, ToggleField } from "@decky/ui";
import { setAppState, useAppState } from "../../util/state";
import { FC, useCallback, useEffect } from "react";
import { getGameConfig, setGameConfig } from "../../util/backend";
import { SelectGameDropdown } from "../dropdowns/SelectGameDropdown";
import { ConfigureAliasesButton } from "./AliasConfigurator";
import { backupGame } from "../../util/syncUtil";
import { RestoreGameModal } from "../modals/RestoreGameModal";
import { FaDownload, FaUpload } from "react-icons/fa";

export const GameConfigurationPanel: FC = () => {
  const { game_info, recent_games_selected, ludusavi_enabled, syncing } = useAppState();
  const syncDisabled = !ludusavi_enabled || syncing;
  const syncIconClass = syncing ? "dls-rotate" : "";
  const setGameInfo = useCallback((e: unknown) => setAppState("game_info", e), []);

  useEffect(() => {
    setGameInfo(undefined);
    if (recent_games_selected) {
      getGameConfig(recent_games_selected).then((e) => setGameInfo(e));
    }
  }, [recent_games_selected]);

  return (
    <>
      <PanelSection>
        <PanelSectionRow>
          <SelectGameDropdown />
        </PanelSectionRow>
        {game_info && (
          <PanelSectionRow>
            <Focusable flow-children="horizontal" style={{ display: "flex", alignItems: "center", gap: "0.5em", marginTop: "0.5em" }}>
              <DialogButton
                onClick={() => backupGame(game_info.alias)}
                disabled={syncDisabled}
                style={{ minWidth: 0, display: "flex", justifyContent: "space-around" }}
              >
                <FaUpload size={16} className={syncIconClass} /> Backup
              </DialogButton>
              <DialogButton
                onClick={() => showModal(<RestoreGameModal game={game_info} />)}
                disabled={syncDisabled}
                style={{ minWidth: 0, display: "flex", justifyContent: "space-around" }}
              >
                <FaDownload size={16} className={syncIconClass} /> Restore
              </DialogButton>
            </Focusable>
          </PanelSectionRow>
        )}
      </PanelSection>
      {game_info && (
        <>
          <PanelSection title="Game Config">
            <PanelSectionRow>
              <ToggleField
                label="Sync after closing game"
                checked={game_info.autoSync}
                onChange={(e) => {
                  const config = { ...game_info, autoSync: e };
                  setGameConfig(config.name, config).then(() => setGameInfo(config));
                }}
              />
            </PanelSectionRow>
            <PanelSectionRow>
              <ConfigureAliasesButton
                game={game_info}
                onChange={(e) => {
                  const config = { ...game_info, alias: e };
                  setGameConfig(config.name, config).then(() => setGameInfo(config));
                }}
              />
            </PanelSectionRow>
          </PanelSection>
        </>
      )}
    </>
  );
};
