import { useState } from "react";

interface CommentFormProps {
  onSubmit: (input: string) => void;
  initialValue?: string;
}

const CommentForm = ({ onSubmit, initialValue = "" }: CommentFormProps) => {
  const [input, setInput] = useState(initialValue);

  return (
    <form
      className="Tip__card rounded-md border border-[#d6d6d6] bg-[#f4f4f4]"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(input);
      }}
    >
      <div className="min-h-[150px] p-2">
        <textarea
          aria-label="Comment"
          className="min-h-[150px] rounded-md border border-[#d6d6d6] bg-[#f4f4f4] p-1"
          placeholder="Add a comment"
          autoFocus
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <div className="flex items-center justify-end pt-1">
          <button
            type="submit"
            aria-label="Save comment"
            className="cursor-pointer rounded-full bg-[#FFBF8F] px-2 py-1 font-sserif text-xs text-white"
          >
            ✔
          </button>
        </div>
      </div>
    </form>
  );
};

export default CommentForm;
