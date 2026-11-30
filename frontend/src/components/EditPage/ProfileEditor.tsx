import { FormEvent, useState } from "react";
import Modal from "../Modal";
import IcontipButton from "./IcontipButton";
import { MAX_PROFILES, newProfile } from "../../lib/types";
import type { CommentedHighlight, Profile } from "../../lib/types";
import textColorIcon from "../../assets/images/profile-config/font-color.svg";
import textBackgroundColorIcon from "../../assets/images/profile-config/highlight-alt.svg";
import fontIcon from "../../assets/images/profile-config/font.svg";
import fontSizeIcon from "../../assets/images/profile-config/font-size.svg";
import alignIcon from "../../assets/images/profile-config/text-align-justify.svg";
import indentIcon from "../../assets/images/profile-config/indent-increase.svg";
import boldIcon from "../../assets/images/profile-config/bold.svg";
import italicIcon from "../../assets/images/profile-config/italic.svg";
import underlineIcon from "../../assets/images/profile-config/underline.svg";
import strikethroughIcon from "../../assets/images/profile-config/strikethrough.svg";
import orderedListIcon from "../../assets/images/profile-config/ordered-list.svg";
import unorderedListIcon from "../../assets/images/profile-config/unordered-list.svg";

interface ProfileEditorProps {
  profiles: Profile[];
  highlights: CommentedHighlight[];
  onSave: (profiles: Profile[]) => Promise<void>;
  onClose: () => void;
}

const selectClass = "rounded-sm bg-[#E1E1E1] px-2 py-0.5 text-sm outline-none";
const toggleClass = (on: boolean) =>
  `flex h-7 w-7 items-center justify-center rounded-md ${on ? "bg-[#FFE7D4]" : "hover:bg-[#FFE7D4]"}`;

const ProfileEditor = ({ profiles, highlights, onSave, onClose }: ProfileEditorProps) => {
  const [local, setLocal] = useState<Profile[]>(() => profiles.map((p) => ({ ...p })));
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const usage = (configID: string) => highlights.filter((h) => h.configID === configID).length;

  const update = <K extends keyof Profile>(index: number, key: K, value: Profile[K]) =>
    setLocal((prev) => prev.map((p, i) => (i === index ? { ...p, [key]: value } : p)));

  const remove = (configID: string) => {
    setLocal((prev) => prev.filter((p) => p.configID !== configID));
    setConfirmRemove(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave(local);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your colours.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Colour profiles" onClose={onClose} maxWidth="max-w-5xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-gray-500">
          Each highlight colour maps to a style in the outline. Up to {MAX_PROFILES} colours.
        </p>
        <div className="flex flex-wrap justify-center gap-3 rounded-lg border border-[#d4d4d4] p-3 xl:justify-start">
          {local.map((profile, index) => {
            const used = usage(profile.configID);
            return (
              <fieldset
                key={profile.configID}
                className="flex w-full max-w-[420px] gap-3 rounded-md border border-gray-300 bg-[#EEEEEE] p-4 shadow-sm"
              >
                <legend className="sr-only">Colour {index + 1}</legend>
                <div className="flex flex-col items-center gap-2">
                  <label
                    className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border border-gray-300"
                    style={{ backgroundColor: profile.configColor }}
                  >
                    <span className="sr-only">Highlight colour</span>
                    <input
                      type="color"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      value={profile.configColor}
                      onChange={(e) => update(index, "configColor", e.target.value)}
                    />
                  </label>
                  <span className="rounded-sm bg-[#E1E1E1] px-1 text-xs">
                    {profile.configColor.toUpperCase()}
                  </span>
                  {index < 9 && <kbd className="text-xs text-gray-400">key {index + 1}</kbd>}
                  <button
                    type="button"
                    onClick={() =>
                      used > 0 ? setConfirmRemove(profile.configID) : remove(profile.configID)
                    }
                    className="rounded bg-[#E1E1E1] px-3 text-sm text-[#333333] hover:text-[#FE3E3E]"
                  >
                    Remove
                  </button>
                </div>

                <div className="flex w-full flex-col gap-2 text-sm">
                  {confirmRemove === profile.configID ? (
                    <div role="alert" className="flex flex-col gap-2 rounded bg-white p-2">
                      <p>
                        {used} highlight{used === 1 ? " uses" : "s use"} this colour. They’ll stay
                        in the document and outline, without this formatting.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => remove(profile.configID)}
                          className="rounded bg-red-500 px-3 py-0.5 text-white"
                        >
                          Remove colour
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemove(null)}
                          className="rounded bg-gray-300 px-3 py-0.5"
                        >
                          Keep
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <label className="flex items-center gap-2">
                        <span className="w-12 shrink-0 text-gray-600">Label</span>
                        <input
                          type="text"
                          maxLength={40}
                          placeholder="e.g. Heading, Key term"
                          value={profile.label}
                          onChange={(e) => update(index, "label", e.target.value)}
                          className="w-full rounded-sm bg-white px-2 py-0.5"
                        />
                      </label>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <label className="flex items-center gap-1.5">
                          <IcontipButton
                            icon={textColorIcon}
                            iconSize="w-3.5"
                            tooltipText="Text colour"
                            direction="left"
                          />
                          <input
                            type="color"
                            value={profile.color}
                            onChange={(e) => update(index, "color", e.target.value)}
                            className="h-5 w-8 cursor-pointer"
                          />
                        </label>
                        <div className="flex items-center gap-1.5">
                          <IcontipButton
                            icon={textBackgroundColorIcon}
                            iconSize="w-3.5"
                            tooltipText="Text background colour"
                            direction="left"
                          />
                          <input
                            type="color"
                            aria-label="Text background colour"
                            value={profile.background || "#ffffff"}
                            onChange={(e) => update(index, "background", e.target.value)}
                            className="h-5 w-8 cursor-pointer"
                          />
                          {profile.background ? (
                            <button
                              type="button"
                              className="text-xs underline"
                              onClick={() => update(index, "background", "")}
                            >
                              None
                            </button>
                          ) : (
                            <span className="text-xs text-gray-500">None</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <label className="flex items-center gap-1.5">
                          <IcontipButton
                            icon={fontIcon}
                            iconSize="w-3"
                            tooltipText="Font"
                            direction="left"
                          />
                          <select
                            className={selectClass}
                            value={profile.font}
                            onChange={(e) =>
                              update(index, "font", e.target.value as Profile["font"])
                            }
                          >
                            <option value="serif">Serif</option>
                            <option value="sans-serif">Sans serif</option>
                            <option value="monospace">Monospace</option>
                          </select>
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-gray-600">H</span>
                          <span className="sr-only">Heading level</span>
                          <select
                            className={selectClass}
                            value={profile.header}
                            onChange={(e) => update(index, "header", Number(e.target.value))}
                          >
                            <option value={0}>Normal text</option>
                            {[1, 2, 3, 4, 5, 6].map((n) => (
                              <option key={n} value={n}>
                                Heading {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex items-center gap-1.5">
                          <IcontipButton
                            icon={fontSizeIcon}
                            iconSize="w-3.5"
                            tooltipText="Font size"
                            direction="left"
                          />
                          <select
                            className={selectClass}
                            value={profile.size}
                            onChange={(e) =>
                              update(index, "size", e.target.value as Profile["size"])
                            }
                          >
                            <option value="small">Small</option>
                            <option value="normal">Normal</option>
                            <option value="large">Large</option>
                            <option value="huge">Huge</option>
                          </select>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <label className="flex items-center gap-1.5">
                          <IcontipButton
                            icon={alignIcon}
                            iconSize="w-3.5"
                            tooltipText="Text alignment"
                            direction="left"
                          />
                          <select
                            className={selectClass}
                            value={profile.align}
                            onChange={(e) =>
                              update(index, "align", e.target.value as Profile["align"])
                            }
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                            <option value="justify">Justify</option>
                          </select>
                        </label>
                        <label className="flex items-center gap-1.5">
                          <IcontipButton
                            icon={indentIcon}
                            iconSize="w-3.5"
                            tooltipText="Indent"
                            direction="left"
                          />
                          <select
                            className={selectClass}
                            value={profile.indent}
                            onChange={(e) => update(index, "indent", Number(e.target.value))}
                          >
                            <option value={0}>No indent</option>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                Level {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            ["bold", boldIcon, "Bold"],
                            ["italic", italicIcon, "Italic"],
                            ["underline", underlineIcon, "Underline"],
                            ["strike", strikethroughIcon, "Strikethrough"],
                          ] as const
                        ).map(([key, icon, label]) => (
                          <IcontipButton
                            key={key}
                            icon={icon}
                            iconSize="w-3"
                            tooltipText={label}
                            pressed={profile[key]}
                            onClick={() => update(index, key, !profile[key])}
                            className={toggleClass(profile[key])}
                          />
                        ))}
                        {(
                          [
                            ["bullet", unorderedListIcon, "Bulleted list"],
                            ["ordered", orderedListIcon, "Numbered list"],
                            ["check", unorderedListIcon, "Checklist"],
                          ] as const
                        ).map(([value, icon, label]) => (
                          <span key={value} className="relative">
                            <IcontipButton
                              icon={icon}
                              iconSize="w-3"
                              tooltipText={label}
                              pressed={profile.list === value}
                              onClick={() =>
                                update(index, "list", profile.list === value ? "" : value)
                              }
                              className={toggleClass(profile.list === value)}
                            />
                            {value === "check" && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute -right-0.5 -top-1 text-[9px]"
                              >
                                ☑
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </fieldset>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3">
          <span className="mr-auto text-xs text-gray-500">
            {local.length} / {MAX_PROFILES}
          </span>
          <button
            type="button"
            disabled={local.length >= MAX_PROFILES}
            onClick={() => setLocal((prev) => [...prev, newProfile()])}
            className="rounded-md bg-[#E1E1E1] px-8 py-2 text-[#383838] disabled:opacity-50"
          >
            Add colour
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-[#FF903D] px-8 py-2 text-white disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ProfileEditor;
