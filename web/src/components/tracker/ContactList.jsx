import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { sanitizeHttpUrl } from "../../lib/tracker/duplicate";

const inputCls =
  "min-h-[36px] w-full rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#FBF8F3]/60 px-2.5 text-[13px] text-[#2B241D] outline-none hover:bg-white focus:border-[#2B241D] focus:bg-white";

export function ContactList({ contacts = [], onSaveContacts }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [linkedin, setLinkedin] = useState("");

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const next = [
      ...contacts,
      {
        id: crypto.randomUUID ? crypto.randomUUID() : `c-${Date.now().toString(36)}`,
        name: name.trim(),
        role: role.trim(),
        email: email.trim(),
        phone: phone.trim(),
        linkedin: sanitizeHttpUrl(linkedin),
      },
    ];
    await onSaveContacts(next);
    setName("");
    setRole("");
    setEmail("");
    setPhone("");
    setLinkedin("");
    setOpen(false);
  };

  const remove = (id) => {
    onSaveContacts(contacts.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-2.5">
      {contacts.length > 0 && (
        <ul className="space-y-1.5">
          {contacts.map((c) => (
            <li
              key={c.id}
              className="flex items-start justify-between gap-2 rounded-[10px] border border-[rgb(43_36_29/0.08)] bg-[#FBF8F3] px-3 py-2 text-[13px]"
            >
              <div className="min-w-0">
                <p className="font-medium text-[#2B241D]">
                  {c.name} {c.role && <span className="font-normal text-[#6B5A49]">· {c.role}</span>}
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-[#6B5A49]">
                  {c.email && <span>{c.email}</span>}
                  {c.phone && <span>{c.phone}</span>}
                  {sanitizeHttpUrl(c.linkedin) && (
                    <a
                      href={sanitizeHttpUrl(c.linkedin)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2F5F9E] hover:underline"
                    >
                      LinkedIn
                    </a>
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Remove contact ${c.name}`}
                onClick={() => remove(c.id)}
                className="rounded p-1 text-[#6B5A49] hover:bg-[#A14A3D]/10 hover:text-[#A14A3D]"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 rounded-[8px] px-2 py-1 text-[12.5px] font-medium text-[#6B5A49] hover:bg-[#F3EEE6] hover:text-[#2B241D]"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add contact
        </button>
      ) : (
        <form onSubmit={add} className="space-y-2 rounded-[10px] border border-[rgb(43_36_29/0.10)] bg-[#FBF8F3]/70 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <input required aria-label="Contact name" placeholder="Name *" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
            <input aria-label="Contact role" placeholder="Role (e.g. Recruiter)" value={role} onChange={(e) => setRole(e.target.value)} className={inputCls} />
            <input aria-label="Contact email" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
            <input aria-label="Contact phone" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
          </div>
          <input aria-label="Contact LinkedIn URL" placeholder="https://linkedin.com/in/..." value={linkedin} onChange={(e) => setLinkedin(e.target.value)} className={inputCls} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-[8px] px-3 py-1 text-[12px] text-[#6B5A49] hover:bg-[#F3EEE6]">
              Cancel
            </button>
            <button type="submit" className="rounded-[8px] bg-[#2B241D] px-3 py-1 text-[12px] font-medium text-[#FBF8F3] hover:bg-[#3d332a]">
              Save contact
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
