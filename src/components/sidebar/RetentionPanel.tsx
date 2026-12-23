import { DialogButton, Field, Focusable, PanelSection, PanelSectionRow } from "@decky/ui";
import { toaster } from "@decky/api";
import { FC, useCallback, useEffect, useRef, useState } from "react";
import { FaMinus, FaPlus } from "react-icons/fa";
import { getAllBackups, getLudusaviConfig, log, setLudusaviRetention } from "../../util/backend";
import { exceedsRetention } from "../../util/retention";

const SAVE_DELAY_MS = 1000;
const MAX_BACKUPS = 255;
const MAX_NAMED_GAMES = 3;

// Decky leaves the message out of a Python error; the reason is only in its stack.
const logError = (e: Error) => log(e.stack ?? `${e}`, "error");

const buttonStyle = { minWidth: 0, width: "40px", height: "40px", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" };

const BackupCountField: FC<{ label: string; value?: number; min: number; onChange: (value: number) => void }> = ({ label, value, min, onChange }) => {
  const step = (by: number) => {
    if (value !== undefined) {
      onChange(Math.min(MAX_BACKUPS, Math.max(min, value + by)));
    }
  };

  return (
    <Field label={label} childrenContainerWidth="min">
      <Focusable flow-children="horizontal" style={{ display: "flex", alignItems: "center" }}>
        <DialogButton aria-label={`Fewer ${label}`} onClick={() => step(-1)} style={buttonStyle}>
          <FaMinus size={12} />
        </DialogButton>
        <div style={{ width: "40px", textAlign: "center" }}>{value}</div>
        <DialogButton aria-label={`More ${label}`} onClick={() => step(1)} style={buttonStyle}>
          <FaPlus size={12} />
        </DialogButton>
      </Focusable>
    </Field>
  );
};

export const RetentionPanel: FC = () => {
  const [loadedRetention, setLoadedRetention] = useState<LudusaviRetention>();
  const [retention, setRetention] = useState<LudusaviRetention>();
  const [games, setGames] = useState<LudusaviBackupListResponse["games"]>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  const loadRetention = useCallback(async () => {
    const config = await getLudusaviConfig();

    setLoadedRetention(config.backup.retention);
    setRetention(config.backup.retention);
  }, []);

  useEffect(() => {
    loadRetention().catch(logError);
  }, [loadRetention]);

  // Closing the menu unmounts the panel; the timer runs on, so the last change is still saved.
  const changeRetention = (change: Partial<LudusaviRetention>) => {
    const changed = { ...retention!, ...change };
    setRetention(changed);

    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setLudusaviRetention(changed).catch((e) => {
        logError(e);
        toaster.toast({ title: "Backups to Keep Not Saved", body: "Check Plugin Logs." });
        return loadRetention();
      });
    }, SAVE_DELAY_MS);
  };

  const lowered = retention && loadedRetention && 
                  (retention.full < loadedRetention.full || retention.differential < loadedRetention.differential);

  useEffect(() => {
    if (lowered) {
      getAllBackups()
        .then((r) => setGames(r.games))
        .catch(logError);
    }
  }, [lowered]);

  const losingGames = lowered ? Object.keys(games).filter((name) => exceedsRetention(games[name].backups, retention)) : [];
  const namedGames = losingGames.slice(0, MAX_NAMED_GAMES).join(", ");

  return (
    <PanelSection title="Backups to Keep">
      <PanelSectionRow>
        <BackupCountField label="Full" min={1} value={retention?.full} onChange={(full) => changeRetention({ full })} />
      </PanelSectionRow>
      <PanelSectionRow>
        <BackupCountField label="Differential" min={0} value={retention?.differential} onChange={(differential) => changeRetention({ differential })} />
      </PanelSectionRow>
      {losingGames.length > 0 && (
        <PanelSectionRow>
          <div style={{ paddingTop: "0.75em", fontSize: "0.75em", color: "#ffc669" }}>
            Next sync will delete older backups: {namedGames}
            {losingGames.length > MAX_NAMED_GAMES && " and more"}.
          </div>
        </PanelSectionRow>
      )}
    </PanelSection>
  );
};
