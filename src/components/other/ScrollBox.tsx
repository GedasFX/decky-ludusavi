import { Focusable, FocusableProps, ScrollPanelGroup } from "@decky/ui";
import { CSSProperties, FC, ReactNode, Ref, RefAttributes } from "react";

// Both take these props, but @decky/ui's types leave them out.
type PanelProps = FocusableProps & RefAttributes<HTMLDivElement> & { focusable: boolean };
const ScrollPanel = ScrollPanelGroup as FC<PanelProps>;
const ScrollContent = Focusable as FC<PanelProps>;

export const ScrollBox: FC<{ children: ReactNode; style?: CSSProperties; scrollRef?: Ref<HTMLDivElement> }> = ({ children, style, scrollRef }) => (
  // The D-pad scrolls the panel only while something inside it has the focus.
  <ScrollPanel
    ref={scrollRef}
    focusable={false}
    style={{
      overflowY: "auto",
      padding: "0.25em 0.75em",
      fontSize: "smaller",
      background: "rgba(0, 0, 0, 0.3)",
      border: "1px solid rgba(255, 255, 255, 0.15)",
      // Steam hides scrollbars, and nothing else shows that there is more.
      scrollbarWidth: "thin",
      scrollbarColor: "rgba(255, 255, 255, 0.5) transparent",
      ...style,
    }}
  >
    <ScrollContent focusable>{children}</ScrollContent>
  </ScrollPanel>
);
