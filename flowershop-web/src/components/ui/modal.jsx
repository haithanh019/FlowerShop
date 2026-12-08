"use client";

import Button from "./button";
import Dialog from "./dialog";

export default function Modal({ open, onOpenChange, title, description, children }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="mt-5 wrap-break-word">{children}</div>
      <div className="mt-6 flex justify-end">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Đóng
        </Button>
      </div>
    </Dialog>
  );
}
