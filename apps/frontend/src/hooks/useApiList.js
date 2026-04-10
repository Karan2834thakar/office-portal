import { useEffect, useState } from "react";
import { api } from "../services/api";

export const useApiList = (endpoint) => {
  const [state, setState] = useState({ loading: true, items: [], error: "" });

  useEffect(() => {
    let mounted = true;
    api
      .get(endpoint)
      .then((res) => {
        if (!mounted) return;
        const payload = res.data.data;
        const items = Array.isArray(payload) ? payload : payload?.items ?? [];
        setState({ loading: false, items, error: "" });
      })
      .catch((err) => {
        if (!mounted) return;
        setState({ loading: false, items: [], error: err.response?.data?.message ?? "Failed to load" });
      });
    return () => {
      mounted = false;
    };
  }, [endpoint]);

  return state;
};
