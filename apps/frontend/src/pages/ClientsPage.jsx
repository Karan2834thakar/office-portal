import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  companyName: "",
  contactPerson: "",
  email: "",
  phone: "",
  stage: "lead",
  source: ""
};

export const ClientsPage = () => {
  const { can } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [draftStage, setDraftStage] = useState({});

  const canCreate = can("clients:create");
  const canUpdate = can("clients:update");
  const canDelete = can("clients:delete");

  const loadClients = async () => {
    const response = await api.get("/clients");
    const items = response.data.data?.items ?? [];
    setClients(items);
    setDraftStage((prev) => {
      const next = {};
      items.forEach((item) => {
        next[item._id] = prev[item._id] ?? item.stage;
      });
      return next;
    });
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      await loadClients();
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load clients.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onCreate = async (event) => {
    event.preventDefault();
    setFormMessage("");
    if (!form.companyName.trim()) {
      setFormMessage("Company name is required.");
      return;
    }
    try {
      await api.post("/clients", {
        companyName: form.companyName.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        stage: form.stage,
        source: form.source.trim()
      });
      setForm(initialForm);
      setFormMessage("Client created successfully.");
      await loadClients();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to create client.");
    }
  };

  const onSave = async (clientId) => {
    setRowMessage("");
    try {
      await api.patch(`/clients/${clientId}`, { stage: draftStage[clientId] });
      setRowMessage("Client updated successfully.");
      await loadClients();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update client.");
    }
  };

  const onDelete = async (clientId) => {
    setRowMessage("");
    try {
      await api.delete(`/clients/${clientId}`);
      setRowMessage("Client deleted successfully.");
      await loadClients();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to delete client.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "companyName", label: "Company" },
      { key: "contactPerson", label: "Contact" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
      {
        key: "stage",
        label: "CRM Stage",
        render: (row) =>
          canUpdate ? (
            <select value={draftStage[row._id] ?? row.stage} onChange={(event) => setDraftStage((prev) => ({ ...prev, [row._id]: event.target.value }))}>
              <option value="lead">Lead</option>
              <option value="qualified">Qualified</option>
              <option value="converted">Converted</option>
              <option value="lost">Lost</option>
            </select>
          ) : (
            row.stage
          )
      }
    ];

    if (canUpdate || canDelete) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            {canUpdate ? (
              <button type="button" onClick={() => onSave(row._id)}>
                Save
              </button>
            ) : null}
            {canDelete ? (
              <button type="button" onClick={() => onDelete(row._id)}>
                Delete
              </button>
            ) : null}
          </div>
        )
      });
    }
    return base;
  }, [canDelete, canUpdate, draftStage]);

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Client</h2>
            <p>CRM pipeline with active stages</p>
          </div>
          <form className="clientsForm" onSubmit={onCreate}>
            <input value={form.companyName} placeholder="Company name *" onChange={(event) => setForm((prev) => ({ ...prev, companyName: event.target.value }))} />
            <input value={form.contactPerson} placeholder="Contact person" onChange={(event) => setForm((prev) => ({ ...prev, contactPerson: event.target.value }))} />
            <input value={form.email} type="email" placeholder="Email" onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} />
            <input value={form.phone} placeholder="Phone" onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))} />
            <select value={form.stage} onChange={(event) => setForm((prev) => ({ ...prev, stage: event.target.value }))}>
              <option value="lead">Lead</option>
              <option value="qualified">Qualified</option>
              <option value="converted">Converted</option>
              <option value="lost">Lost</option>
            </select>
            <input value={form.source} placeholder="Source" onChange={(event) => setForm((prev) => ({ ...prev, source: event.target.value }))} />
            <button type="submit">Create Client</button>
          </form>
          {formMessage ? <p className={formMessage.includes("success") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}
      {rowMessage ? <p className={rowMessage.includes("success") ? "successText" : "error"}>{rowMessage}</p> : null}
      <TableView title="Clients & CRM" columns={columns} rows={clients} loading={loading} error={error} />
    </div>
  );
};
