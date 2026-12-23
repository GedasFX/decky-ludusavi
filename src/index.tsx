import { definePlugin } from "@decky/api";
import { FC } from "react";
import { LuDatabaseBackup } from "react-icons/lu";
import LudusaviVersionPanel from "./components/sidebar/LusudaviVersionPanel";
import appState, { useAppState } from "./util/state";
import ConfigurationPanel from "./components/sidebar/ConfigurationPanel";
import { GameConfigurationPanel } from "./components/sidebar/GameConfigurationPanel";
import { registerDependencies } from "./util/registrations";

const Content: FC = () => {
  const { ludusavi_enabled } = useAppState();

  if (!ludusavi_enabled) {
    <LudusaviVersionPanel />;
  }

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
      <GameConfigurationPanel />
      <ConfigurationPanel />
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
