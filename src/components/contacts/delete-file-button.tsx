"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteContactsFile } from "@/app/actions/contacts";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";

/** Delete, then "Delete for good?" – so a file isn't lost by a stray tap. */
export function DeleteFileButton({ fileId, name, keepsContacts = false }: { fileId: string; name: string; keepsContacts?: boolean }) {
  const [asking, setAsking] = useState(false);
  const { state, onSubmit, pending } = useFormAction(deleteContactsFile);
  if (!asking) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(true)} aria-label={`Delete ${name}`}>
        <Trash2 className="size-4" aria-hidden />
        Delete
      </Button>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="fileId" value={fileId} />
      <span className="text-sm text-ink-2">{keepsContacts ? "Delete the file for good? Contacts from it stay in the list." : "Delete for good?"}</span>
      <SubmitButton pending={pending} pendingLabel="Deleting…" size="sm" variant="danger">
        Yes, delete
      </SubmitButton>
      <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(false)}>
        Keep it
      </Button>
      {state.error ? <FormMessage state={state} /> : null}
    </form>
  );
}
