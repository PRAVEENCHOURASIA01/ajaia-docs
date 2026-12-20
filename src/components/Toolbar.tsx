"use client";

import type { Editor } from "@tiptap/react";

type BlockType = "paragraph" | "h1" | "h2" | "h3";

function currentBlock(editor: Editor): BlockType {
  for (const level of [1, 2, 3] as const) {
    if (editor.isActive("heading", { level })) return `h${level}`;
  }
  return "paragraph";
}

export function Toolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return <div className="toolbar" aria-hidden />;

  const setBlock = (value: BlockType) => {
    const chain = editor.chain().focus();
    if (value === "paragraph") chain.setParagraph().run();
    else chain.setHeading({ level: Number(value.slice(1)) as 1 | 2 | 3 }).run();
  };

  const btn = (label: string, title: string, active: boolean, onClick: () => void, disabled = false, cls = "") => (
    <button
      type="button"
      className={`tb-btn ${active ? "is-active" : ""} ${cls}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {btn("↶", "Undo (Ctrl+Z)", false, () => editor.chain().focus().undo().run(), !editor.can().undo())}
      {btn("↷", "Redo (Ctrl+Shift+Z)", false, () => editor.chain().focus().redo().run(), !editor.can().redo())}
      <span className="tb-sep" />
      <select
        className="tb-select"
        aria-label="Text style"
        value={currentBlock(editor)}
        onChange={(e) => setBlock(e.target.value as BlockType)}
      >
        <option value="paragraph">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>
      <span className="tb-sep" />
      {btn(
        "B",
        "Bold (Ctrl+B)",
        editor.isActive("bold"),
        () => editor.chain().focus().toggleBold().run(),
        false,
        "tb-bold",
      )}
      {btn(
        "I",
        "Italic (Ctrl+I)",
        editor.isActive("italic"),
        () => editor.chain().focus().toggleItalic().run(),
        false,
        "tb-italic",
      )}
      {btn(
        "U",
        "Underline (Ctrl+U)",
        editor.isActive("underline"),
        () => editor.chain().focus().toggleUnderline().run(),
        false,
        "tb-underline",
      )}
      {btn(
        "S",
        "Strikethrough",
        editor.isActive("strike"),
        () => editor.chain().focus().toggleStrike().run(),
        false,
        "tb-strike",
      )}
      <span className="tb-sep" />
      {btn("• List", "Bulleted list", editor.isActive("bulletList"), () =>
        editor.chain().focus().toggleBulletList().run(),
      )}
      {btn("1. List", "Numbered list", editor.isActive("orderedList"), () =>
        editor.chain().focus().toggleOrderedList().run(),
      )}
      {btn("❝", "Quote", editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run())}
      <span className="tb-sep" />
      {btn("Clear", "Clear formatting", false, () => editor.chain().focus().unsetAllMarks().clearNodes().run())}
    </div>
  );
}
