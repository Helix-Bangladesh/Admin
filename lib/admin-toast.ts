import { useSyncExternalStore } from "react";

export type AdminToastType = "success" | "info" | "error";

export interface AdminToast {
  id: string;
  type: AdminToastType;
  message: string;
}

type ToastListener = () => void;

let toastCounter = 0;
let toasts: AdminToast[] = [];
const listeners = new Set<ToastListener>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: ToastListener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return toasts;
}

function getServerSnapshot() {
  return [] as AdminToast[];
}

export function useAdminToasts() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function addAdminToast(message: string, type: AdminToastType = "success") {
  const id = `admin-toast-${Date.now()}-${toastCounter++}`;
  toasts = [...toasts, { id, type, message }];
  emit();

  window.setTimeout(() => {
    toasts = toasts.filter((toast) => toast.id !== id);
    emit();
  }, 3000);

  return id;
}

export function removeAdminToast(id: string) {
  toasts = toasts.filter((toast) => toast.id !== id);
  emit();
}
