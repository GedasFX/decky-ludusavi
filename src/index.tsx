import { definePlugin } from "@decky/api";
import { FC } from "react";
import { LuDatabaseBackup } from "react-icons/lu";
import LudusaviVersionPanel from "./components/sidebar/LusudaviVersionPanel";
import appState, { useAppState } from "./util/state";
import ConfigurationPanel from "./components/sidebar/ConfigurationPanel";
import { GameConfigurationPanel } from "./components/sidebar/GameConfigurationPanel";
import { RetentionPanel } from "./components/sidebar/RetentionPanel";
import { registerDependencies } from "./util/registrations";

const Content: FC = () => {
  const { ludusavi_enabled } = useAppState();

  return (
    <>
      <style>
        {`
          .dls-rotate {
            animation: dlsrotate 1s infinite cubic-bezier(0.46, 0.03, 0.52, 0.96);
          }

          @keyframes dlsrotate {
            from { transform: rotate(0deg); }
            to { transform: rotate(359deg); }
          }
        `}
      </style>
      {ludusavi_enabled && (
        <>
          <GameConfigurationPanel />
          <ConfigurationPanel />
          <RetentionPanel />
        </>
      )}
      <LudusaviVersionPanel />
    </>
  );
};

export default definePlugin(() => {
  appState.initialize();
  const unregisterDependencies = registerDependencies();

  return {
    name: "Decky Ludusavi",
    content: <Content />,
    icon: <LuDatabaseBackup />,
    onDismount: () => {
      unregisterDependencies();
    },
  };
});
