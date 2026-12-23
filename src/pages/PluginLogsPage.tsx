import { routerHook } from "@decky/api";
import { Navigation } from "@decky/ui";
import React, { useEffect, useRef, useState } from "react";
import { ScrollBox } from "../components/other/ScrollBox";
import { getPluginLogs } from "../util/backend";

const LogsView: React.FC = () => {
  const [logs, setLogs] = useState<string[]>();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const idx = setInterval(() => {
      getPluginLogs()
        .then((logs) => {
          setLogs(logs);
        })
        .catch((e) => {
          console.error(e);
        });
    }, 1000);

    return () => {
      clearInterval(idx);
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [logs]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box", padding: "40px 1em 50px" }}>
      <h2 style={{ flexShrink: 0 }}>Decky Ludusavi - Plugin Logs</h2>
      <ScrollBox scrollRef={scrollRef} style={{ flexGrow: 1, minHeight: 0 }}>
        <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>{logs}</pre>
      </ScrollBox>
    </div>
  );
};

const page = {
  register: () => {
    routerHook.addRoute("/decky-ludusavi/plugin-logs", () => {
      return <LogsView />;
    });

    return { unregister: () => routerHook.removeRoute("/decky-ludusavi/plugin-logs") };
  },
  navigate: () => {
    Navigation.Navigate("/decky-ludusavi/plugin-logs");
    Navigation.CloseSideMenus();
  },
};

export default page;
