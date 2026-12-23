import { ConfirmModal, DialogButton, Dropdown, Focusable } from "@decky/ui";
import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { GameInfo, setAppState, useAppState } from "../../util/state";
import { getGameCloudState, getGameBackups, getLudusaviConfig, restorePreview, syncGameCloudState, restore } from "../../util/backend";
import DeckyStoreButton from "../other/DeckyStoreButton";
import { FileList } from "../other/FileList";
import { toaster } from "@decky/api";
import { FaDownload, FaUpload } from "react-icons/fa";

const ModalBody: FC<{ game: GameInfo; setSelectedBackup: (backupId?: string) => void }> = ({ game, setSelectedBackup }) => {
  const [ludusaviConfig, setLudusaviConfig] = useState<LudusaviConfig>();
  const [cloudStatus, setCloudStatus] = useState<"OK" | "Disabled" | "Out of Sync" | "Unknown Game">();

  const [cloudMessage, setCloudMessage] = useState<string>();
  const [outOfSyncFiles, setOutOfSyncFiles] = useState<LudusaviFileChanges>({});
  const [backups, setBackups] = useState<LudusaviBackupItem[]>();

  // On mount, load config.
  useEffect(() => {
    getLudusaviConfig().then((config) => {
      setLudusaviConfig(config);
    });
  }, []);

  const refreshCloudStatus = useCallback(() => {
    setCloudStatus(undefined);
    setCloudMessage(undefined);
    if (ludusaviConfig) {
      if (ludusaviConfig.cloud && ludusaviConfig.cloud.remote && ludusaviConfig.cloud.synchronize) {
        getGameCloudState(game.alias).then((r) => {
          if (r.errors?.unknownGames) {
            setCloudStatus("Unknown Game");
          } else if (r.errors) {
            setCloudStatus("Disabled");
            setCloudMessage(r.errors.pluginError);
          } else if (r.cloud) {
            setCloudStatus("Out of Sync");
            setOutOfSyncFiles(r.cloud);
          } else {
            setCloudStatus("OK");
          }
        });
      } else {
        setCloudStatus("Disabled");
      }
    }
  }, [ludusaviConfig, game.alias]);

  // Once config is loaded, perform initial checks, like cloud status and if game exists in first place.
  useEffect(() => {
    refreshCloudStatus();
  }, [refreshCloudStatus]);

  // If cloud is OK, fetch backups.
  useEffect(() => {
    if (cloudStatus === "OK" || cloudStatus === "Disabled") {
      getGameBackups(game.alias).then((r) => {
        const backups = r.games[game.alias]?.backups;
        if (r.errors || !backups) {
          setCloudStatus("Unknown Game");
          return;
        }

        setBackups(backups);
      });
    } else {
      setBackups(undefined);
    }
  }, [cloudStatus, game.alias]);

  const progress = useMemo(() => {
    let res = "Fetching Ludusavi Config... ";
    if (!ludusaviConfig) return { text: res, inProgress: true };
    res += "OK\n";

    res += "Checking Cloud Status (might take a minute)...";
    if (!cloudStatus) return { text: res, inProgress: true };

    res += `${cloudStatus}\n`;
    if (cloudStatus === "Out of Sync" || cloudStatus === "Unknown Game") return { text: res, inProgress: false };

    res += "Fetching Backups... ";
    if (!backups) return { text: res, inProgress: true };
    res += "OK\n";

    return { text: res, inProgress: false };
  }, [ludusaviConfig, cloudStatus, backups]);

  if (progress.inProgress) {
    return (
      <div>
        <h3>Loading...</h3>
        <p style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{progress.text}</p>
      </div>
    );
  }

  if (cloudStatus === "Unknown Game") {
    return (
      <p>
        [<b style={{ color: "red" }}>ERROR</b>] The game {game.alias} could not be recognized. If this is a custom non-steam game, make sure to first add it to
        Ludusavi in Desktop mode.
      </p>
    );
  }

  if (cloudStatus === "Out of Sync") {
    return <OutOfSyncSection game={game} files={outOfSyncFiles} refreshCloudStatus={refreshCloudStatus} />;
  }

  return (
    <>
      {cloudMessage && (
        <>
          <p style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", marginBottom: "0.25em" }}>{cloudMessage}</p>
          <p style={{ fontSize: "smaller", marginTop: 0 }}>You can still restore a local backup, but the cloud may have a newer one.</p>
        </>
      )}
      <BackupsDropdown game={game} backups={backups} onSelected={setSelectedBackup} />
    </>
  );
};

const OutOfSyncSection: FC<{ game: GameInfo; files: LudusaviFileChanges; refreshCloudStatus: () => void }> = ({ game, files, refreshCloudStatus }) => {
  const { syncing } = useAppState();

  const handleCallback = useCallback(
    (direction: "upload" | "download") => {
      setAppState("syncing", true);
      syncGameCloudState(game.alias, direction)
        .then((r) => {
          if (r.errors) {
            toaster.toast({ title: "⛔ Ludusavi: Replace Failed", body: "Check Plugin Logs for details." });
          }

          refreshCloudStatus();
        })
        .finally(() => {
          setAppState("syncing", false);
        });
    },
    [game.alias]
  );

  return (
    <>
      <p>
        [<b style={{ color: "red" }}>ERROR</b>] Remote backups out of sync with local repository. You will need to replace local repository with remote or
        vice-versa. If you are unsure what this means, try resolving the issue in the Ludusavi Desktop GUI.
      </p>
      <p>The changed files are listed below.</p>
      <FileList files={files} />
      <Focusable flow-children="horizontal" style={{ display: "flex", gap: "0.5em", marginTop: "0.5em" }}>
        <DialogButton onClick={() => handleCallback("download")} disabled={syncing} style={{ minWidth: 0 }}>
          <DeckyStoreButton icon={<FaDownload />}>Replace Local Data with Cloud</DeckyStoreButton>
        </DialogButton>
        <DialogButton onClick={() => handleCallback("upload")} disabled={syncing} style={{ minWidth: 0 }}>
          <DeckyStoreButton icon={<FaUpload />}>Replace Cloud Data with Local</DeckyStoreButton>
        </DialogButton>
      </Focusable>
    </>
  );
};

const PreviewSection: FC<{ preview: LudusaviBackupResponse }> = ({ preview }) => {
  if (preview.errors?.pluginError) return <p>{preview.errors.pluginError}</p>;

  const files: LudusaviFileChanges = Object.assign({}, ...Object.values(preview.games).flatMap((game) => [game.files, game.registry]));
  const changes = Object.values(files);
  const changed = changes.filter((f) => f.change !== "Same").length;

  return (
    <>
      <div style={{ margin: "0.5em 0" }}>
        {changes.length} file(s) · {(preview.overall.processedBytes / 1_000_000).toFixed(2)} MB · {changed} will change
      </div>
      <FileList files={files} />
    </>
  );
};

const BackupsDropdown: FC<{ game: GameInfo; backups?: LudusaviBackupItem[]; onSelected: (backupId?: string) => void }> = ({ game, backups, onSelected }) => {
  const backupsList = useMemo(() => {
    if (!backups) return [];
    return backups
      .slice()
      .sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime())
      .map((b) => ({
        label: new Date(b.when).toLocaleString(),
        data: b.name,
      }));
  }, [backups]);

  const [selectedBackup, setSelectedBackup] = useState<string>();
  const [preview, setPreview] = useState<LudusaviBackupResponse>();

  useEffect(() => {
    if (backupsList.length > 0) {
      setSelectedBackup(backupsList[0].data);
    } else {
      setSelectedBackup(undefined);
    }
  }, [backupsList]);

  useEffect(() => {
    setPreview(undefined);

    if (selectedBackup) {
      restorePreview(game.alias, selectedBackup).then((r) => setPreview(r));
    }
  }, [selectedBackup, game.alias]);

  useEffect(() => {
    if (Object.keys(preview?.games ?? {}).length > 0) {
      onSelected(selectedBackup);
    } else {
      onSelected(undefined);
    }
  }, [preview]); // Enable the button after preview load, not after selection.

  return (
    <>
      <Dropdown
        rgOptions={backupsList}
        selectedOption={selectedBackup}
        onChange={(q) => {
          setSelectedBackup(q.data);
        }}
      />
      {preview && <PreviewSection preview={preview} />}
    </>
  );
};

export const RestoreGameModal: FC<{ game: GameInfo; closeModal?: () => void }> = ({ game, closeModal }) => {
  const { syncing } = useAppState();
  const [selectedBackup, setSelectedBackup] = useState<string>();

  return (
    <ConfirmModal
      strTitle={`Restore: ${game.alias}`}
      bOKDisabled={!selectedBackup || syncing}
      onOK={() => {
        setAppState("syncing", true);
        restore(game.alias, selectedBackup!)
          .then((r) => {
            // Cloud errors are only warnings: Ludusavi restores the files anyway.
            if (r.errors?.pluginError) throw r.errors.pluginError;
            if (r.errors?.someGamesFailed) throw "Some files failed; check Plugin Logs.";
            if (Object.keys(r.games).length === 0) throw "The backup was not found.";

            toaster.toast({ title: "Restore Complete", body: `Game ${game.alias} restored from backup ${selectedBackup}` });
          })
          .catch((e) => {
            console.error(e);
            toaster.toast({ title: "Restore Failed", body: `${e}` });
          })
          .finally(() => {
            setAppState("syncing", false);
          });
      }}
      closeModal={closeModal}
      onCancel={closeModal}
    >
      <ModalBody game={game} setSelectedBackup={setSelectedBackup} />
    </ConfirmModal>
  );
};
