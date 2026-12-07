"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { notify } from "@/lib/ui/notify";

// Temporary design-system fixture; no API calls or business mutations.
export default function FeedbackPreview() {
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleConfirm() {
    setConfirmOpen(false);
    notify("success", "Đã xác nhận mẫu.");
  }

  return (
    <div
      role="region"
      aria-labelledby="feedback-preview-heading"
      className="mt-6 rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10"
    >
      <h2
        id="feedback-preview-heading"
        className="font-display text-2xl font-semibold text-primary"
      >
        Mẫu phản hồi giao diện
      </h2>
      <p className="mt-2 text-sm text-muted">Chỉ minh họa Design System, không thay đổi dữ liệu.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => setModalOpen(true)}>
          Mở cửa sổ mẫu
        </Button>
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>
          Mở xác nhận mẫu
        </Button>
        <Button onClick={() => notify("info", "Thông báo mẫu.")}>Hiện thông báo</Button>
        <Button variant="secondary" onClick={() => notify("error", "Lỗi mẫu.")}>
          Hiện lỗi mẫu
        </Button>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Badge>Chưa xác định</Badge>
        <Badge variant="primary">Nổi bật</Badge>
        <Badge variant="success">Còn hàng</Badge>
        <Badge variant="warning">Chờ xác nhận</Badge>
        <Badge variant="info">Đang giao</Badge>
        <Badge variant="danger">Đã hủy</Badge>
      </div>
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Cửa sổ mẫu"
        description="Minh họa cửa sổ thông tin."
      >
        <p className="text-sm">Bạn có thể đóng bằng nút Đóng hoặc phím Escape.</p>
      </Modal>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={handleConfirm}
        title="Xác nhận thao tác mẫu"
        description="Thao tác này chỉ minh họa, không xóa dữ liệu."
        confirmLabel="Xác nhận mẫu"
        destructive
      />
    </div>
  );
}
