interface LudusaviBackupResponse {
    errors?: {
        cloudConflict: {};
        cloudSyncFailed: {};
        unknownGames: string[];
        pluginError: string;
    };
    overall: {
        processedBytes: number;
    };
    games: {
        [gameName: string]: {
            decision: "Processed";
            change: "New" | "Same" | "Different";
            files: {
                [filePath: string]: {
                    ignored: boolean;
                    change: "New" | "Same" | "Different" | "Removed";
                    bytes: number;
                };
            };
            registry: {
                [registryPath: string]: {
                    change: "New" | "Same" | "Different" | "Removed";
                };
            };
        };
    };
}

interface LudusaviCloudResponse {
    errors?: {
        unknownGames?: string[];
        pluginError?: string;
    };
    cloud?: {
        [filePath: string]: {
            change: "New" | "Same" | "Different" | "Removed";
        };
    };
}

interface LudusaviBackupListResponse {
    games: {
        [gameName: string]: {
            backupPath: string;
            backups: LudusaviBackupItem[];
        };
    }
    errors?: {}
}
interface LudusaviBackupItem {
    name: string;
    when: string;
    os: string;
    locked: false;
}