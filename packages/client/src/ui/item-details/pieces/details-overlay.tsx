import type { ReactNode } from 'react';
import { Modal } from '../../kit';

/** A type's Details (a gun's stats) over the screen: the kit's Modal, with a close button and no actions. */
export function DetailsOverlay({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <Modal title={title} onCancel={onClose} close className="idp-details">
      {children}
    </Modal>
  );
}
