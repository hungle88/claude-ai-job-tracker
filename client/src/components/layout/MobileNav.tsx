import { Modal } from "../ui/Modal";
import { MainNav } from "./navigation";

/** The navigation drawer for screens narrower than 1024 px. Choosing a page closes it. */
export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Navigation" placement="drawer">
      <MainNav onNavigate={onClose} />
    </Modal>
  );
}
