import { Link } from "react-router-dom";
import IcontipButton from "./IcontipButton";
import cottageIcon from "../../assets/images/cottage.svg";
import palletIcon from "../../assets/images/pallet-gr.svg";
import zoomInIcon from "../../assets/images/zoom-in.svg";
import zoomOutIcon from "../../assets/images/zoom-out.svg";
import trashCanIcon from "../../assets/images/trash-can.svg";

interface ControlBarProps {
  onOpenProfiles: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onDeleteAll: () => void;
  canDeleteAll: boolean;
}

const buttonClass = "flex items-center justify-center rounded-xl p-1.5 hover:bg-[#FFE7D4]";

// The narrow bar on the left of the editor.
const ControlBar = ({
  onOpenProfiles,
  onZoomIn,
  onZoomOut,
  onDeleteAll,
  canDeleteAll,
}: ControlBarProps) => (
  <nav
    aria-label="Editor"
    className="flex h-screen w-[56px] shrink-0 flex-col bg-[#F4F4F4] font-sserif"
  >
    <div className="flex h-screen flex-col gap-5 p-[10px]">
      <Link to="/files" aria-label="Back to files" title="Back to files" className={buttonClass}>
        <img src={cottageIcon} alt="" className="w-7" />
      </Link>
      <IcontipButton
        className={buttonClass}
        icon={palletIcon}
        iconSize="w-7"
        tooltipText="Colour profiles"
        onClick={onOpenProfiles}
        direction="right"
      />
      <IcontipButton
        className={buttonClass}
        icon={zoomInIcon}
        iconSize="w-7"
        tooltipText="Zoom in"
        onClick={onZoomIn}
        direction="right"
      />
      <IcontipButton
        className={buttonClass}
        icon={zoomOutIcon}
        iconSize="w-7"
        tooltipText="Zoom out"
        onClick={onZoomOut}
        direction="right"
      />
      <div className="mt-auto">
        <IcontipButton
          className="flex items-center justify-center rounded-xl p-1.5 hover:bg-[#fdcbcb]"
          icon={trashCanIcon}
          iconSize="w-7"
          tooltipText="Delete all highlights"
          onClick={onDeleteAll}
          disabled={!canDeleteAll}
          direction="right"
        />
      </div>
    </div>
  </nav>
);

export default ControlBar;
