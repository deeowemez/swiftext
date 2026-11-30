import "../../styles/ContextMenu.css";
import type { Profile } from "../../lib/types";

export type ContextMenuProps =
  | {
      menuType: "context-menu";
      xPos: number;
      yPos: number;
      editComment: () => void;
      deleteHighlight: () => void;
    }
  | {
      menuType: "viewport-menu";
      xPos: number;
      yPos: number;
      profiles: Profile[];
      selectedConfigID: string;
      onSelectProfile: (profile: Profile) => void;
    };

const ContextMenu = (props: ContextMenuProps) => {
  const style = { top: props.yPos + 2, left: props.xPos + 2 };

  if (props.menuType === "context-menu") {
    return (
      <div role="menu" className="context-menu font-sserif" style={style}>
        <button role="menuitem" type="button" onClick={props.editComment}>
          Edit comment
        </button>
        <button role="menuitem" type="button" onClick={props.deleteHighlight}>
          Delete
        </button>
      </div>
    );
  }

  return (
    <div
      role="menu"
      aria-label="Highlight colour"
      className="viewport-menu font-sserif"
      style={style}
    >
      {props.profiles.length > 0 ? (
        <div className="flex max-w-xs flex-col gap-1 p-1">
          {props.profiles.map((profile, index) => {
            const selected = profile.configID === props.selectedConfigID;
            return (
              <button
                key={profile.configID}
                role="menuitemradio"
                aria-checked={selected}
                type="button"
                onClick={() => props.onSelectProfile(profile)}
                className={`flex items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-[#FFE7D4] ${selected ? "bg-[#FFE7D4]" : ""}`}
              >
                <span
                  className={`h-5 w-5 shrink-0 rounded-full ${selected ? "ring-2 ring-[#2c3e50] ring-offset-1" : ""}`}
                  style={{ backgroundColor: profile.configColor }}
                />
                <span className="truncate">
                  {profile.label || profile.configColor.toUpperCase()}
                </span>
                {index < 9 && <kbd className="ml-auto text-xs text-gray-400">{index + 1}</kbd>}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="p-2 text-sm">No colours yet. Add some in Colour profiles.</p>
      )}
    </div>
  );
};

export default ContextMenu;
