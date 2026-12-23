import { FC } from "react";
import { ScrollBox } from "./ScrollBox";

const shorten = (path: string) => {
  const parts = path.split("/");
  return parts.length > 2 ? `…/${parts.slice(-2).join("/")}` : path;
};

export const FileList: FC<{ files: LudusaviFileChanges }> = ({ files }) => {
  const changedFirst = Object.entries(files).sort(([, a], [, b]) => Number(a.change === "Same") - Number(b.change === "Same"));

  return (
    <ScrollBox style={{ maxHeight: "7.5em" }}>
      {changedFirst.map(([path, { change }]) => (
        <div key={path} style={{ display: "flex", gap: "0.75em", opacity: change === "Same" ? 0.5 : 1 }}>
          <span style={{ flex: "0 0 5em" }}>{change}</span>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shorten(path)}</span>
        </div>
      ))}
    </ScrollBox>
  );
};
