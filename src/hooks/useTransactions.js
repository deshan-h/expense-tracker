import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../supabase';
import toast from 'react-hot-toast';
import { playSuccessSound, playErrorSound } from '../utils/sounds';
import { readCache, writeCache } from '../utils/cache';

const formatTx = (t) => ({
  ...t,
  amount: Number(t.amount) || 0,
  category: t.category_name || t.category || '',
  subcategory: t.subcategory_name || t.subcategory || '',
  isTracked: t.is_tracked ?? t.isTracked ?? true,
});

const sortByDateDesc = (list) =>
  [...list].sort((a, b) => new Date(b.date) - new Date(a.date));

export const useTransactions = (user, categories = []) => {
  const userId = user?.id || null;
  const categoriesRef = useRef(categories);

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  const [transactions, setTransactions] = useState(() =>
    userId ? readCache('transactions', userId, []) : []
  );
  const [loading, setLoading] = useState(() => {
    if (!userId) return true;
    const cached = readCache('transactions', userId, null);
    return cached === null;
  });

  // Persist changes to local cache
  useEffect(() => {
    if (userId && !loading) {
      writeCache('transactions', userId, transactions);
    }
  }, [transactions, userId, loading]);

  const fetchTransactions = useCallback(async () => {
    if (!user) {
      setTransactions([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('v_transactions')
        .select('*')
        .order('date', { ascending: false });

      if (error) throw error;

      if (data) {
        const formatted = data.map(formatTx);
        setTransactions(formatted);
        writeCache('transactions', user.id, formatted);
      }
    } catch (err) {
      console.error('Error fetching transactions:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    // Hydrate cache immediately on user change
    if (userId) {
      const cached = readCache('transactions', userId, null);
      if (cached !== null) {
        setTransactions(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }
    }
    fetchTransactions();

    if (!user) return;

    // Incremental realtime patching instead of full table re-fetch
    const channel = supabase
      .channel('transactions-channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        async (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setTransactions((prev) => prev.filter((t) => t.id !== deletedId));
            }
            return;
          }

          const rowId = payload.new?.id;
          if (!rowId) return;

          const { data: row, error } = await supabase
            .from('v_transactions')
            .select('*')
            .eq('id', rowId)
            .maybeSingle();

          if (error || !row) return;
          const formatted = formatTx(row);

          setTransactions((prev) => {
            const exists = prev.some((t) => t.id === formatted.id);
            const next = exists
              ? prev.map((t) => (t.id === formatted.id ? formatted : t))
              : [formatted, ...prev];
            return sortByDateDesc(next);
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, userId, fetchTransactions]);

  // 0ms local lookup using loaded categories (falls back to DB only on cache miss)
  const resolveCategoryIds = useCallback(async (categoryName, subcategoryName) => {
    let category_id = null;
    let subcategory_id = null;

    if (!categoryName) return { category_id, subcategory_id };

    const cleanCat = categoryName.trim().toLowerCase();
    const cleanSub = subcategoryName ? subcategoryName.trim().toLowerCase() : '';

    const localCat = (categoriesRef.current || []).find(
      (c) => String(c.name || '').trim().toLowerCase() === cleanCat
    );

    if (localCat?.id) {
      category_id = localCat.id;
      if (cleanSub && Array.isArray(localCat.subcategoriesList)) {
        const localSub = localCat.subcategoriesList.find(
          (s) => String(s.name || '').trim().toLowerCase() === cleanSub
        );
        if (localSub?.id) subcategory_id = localSub.id;
      }
      if (!cleanSub || subcategory_id) {
        return { category_id, subcategory_id };
      }
    }

    // Fallback DB lookup only if not present in local cache
    if (!category_id) {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('name', categoryName.trim())
        .maybeSingle();
      if (cat) category_id = cat.id;
    }

    if (category_id && cleanSub && !subcategory_id) {
      const { data: sub } = await supabase
        .from('subcategories')
        .select('id')
        .eq('category_id', category_id)
        .eq('name', subcategoryName.trim())
        .maybeSingle();
      if (sub) subcategory_id = sub.id;
    }

    return { category_id, subcategory_id };
  }, []);

  const addExpense = useCallback(
    async (data) => {
      const tempId = `__temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const isoDate = new Date(data.date).toISOString();
      const optimisticRow = {
        id: tempId,
        type: 'Expense',
        category: data.category || '',
        category_name: data.category || '',
        subcategory: data.subcategory || '',
        subcategory_name: data.subcategory || '',
        amount: parseFloat(data.amount),
        description: data.description || '',
        date: isoDate,
        isTracked: data.isTracked ?? true,
        is_tracked: data.isTracked ?? true,
        __optimistic: true,
      };

      setTransactions((prev) => sortByDateDesc([optimisticRow, ...prev]));

      try {
        const { category_id, subcategory_id } = await resolveCategoryIds(
          data.category,
          data.subcategory
        );

        const { data: inserted, error } = await supabase
          .from('transactions')
          .insert([
            {
              type: 'Expense',
              category_id,
              subcategory_id,
              amount: parseFloat(data.amount),
              description: data.description || '',
              date: isoDate,
              is_tracked: data.isTracked ?? true,
            },
          ])
          .select('id')
          .single();

        if (error) throw error;

        if (inserted?.id) {
          setTransactions((prev) => {
            const withoutDup = prev.filter((t) => t.id !== inserted.id);
            return withoutDup.map((t) =>
              t.id === tempId ? { ...t, id: inserted.id, __optimistic: false } : t
            );
          });
        }

        toast.success('Expense recorded successfully!');
        playSuccessSound();
        return inserted || true;
      } catch (error) {
        setTransactions((prev) => prev.filter((t) => t.id !== tempId));
        console.error('Error adding expense:', error);
        toast.error('Failed to record expense.');
        playErrorSound();
        return false;
      }
    },
    [resolveCategoryIds]
  );

  const addIncome = useCallback(
    async (data) => {
      const tempId = `__temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const isoDate = new Date(data.date).toISOString();
      const optimisticRow = {
        id: tempId,
        type: 'Income',
        category: data.category || '',
        category_name: data.category || '',
        subcategory: data.subcategory || '',
        subcategory_name: data.subcategory || '',
        amount: parseFloat(data.amount),
        description: data.description || '',
        date: isoDate,
        isTracked: true,
        is_tracked: true,
        __optimistic: true,
      };

      setTransactions((prev) => sortByDateDesc([optimisticRow, ...prev]));

      try {
        const { category_id, subcategory_id } = await resolveCategoryIds(
          data.category,
          data.subcategory
        );

        const { data: inserted, error } = await supabase
          .from('transactions')
          .insert([
            {
              type: 'Income',
              category_id,
              subcategory_id,
              amount: parseFloat(data.amount),
              description: data.description || '',
              date: isoDate,
              is_tracked: true,
            },
          ])
          .select('id')
          .single();

        if (error) throw error;

        if (inserted?.id) {
          setTransactions((prev) => {
            const withoutDup = prev.filter((t) => t.id !== inserted.id);
            return withoutDup.map((t) =>
              t.id === tempId ? { ...t, id: inserted.id, __optimistic: false } : t
            );
          });
        }

        toast.success('Income recorded successfully!');
        playSuccessSound();
        return inserted || true;
      } catch (error) {
        setTransactions((prev) => prev.filter((t) => t.id !== tempId));
        console.error('Error adding income:', error);
        if (error?.code === '23514') {
          toast.error('DB constraint blocks negative adjustments. Run "npm run db:push" first.');
        } else {
          toast.error('Failed to record income.');
        }
        playErrorSound();
        return false;
      }
    },
    [resolveCategoryIds]
  );

  const deleteTransaction = useCallback(async (id, options = {}) => {
    let snapshot = null;
    setTransactions((prev) => {
      snapshot = prev;
      return prev.filter((t) => t.id !== id);
    });

    try {
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;

      if (!options.silent) {
        toast.success('Transaction deleted.');
        playSuccessSound();
      }
      return true;
    } catch (error) {
      if (snapshot) setTransactions(snapshot);
      console.error('Error deleting transaction:', error);
      toast.error('Failed to delete transaction.');
      playErrorSound();
      return false;
    }
  }, []);

  const updateTransaction = useCallback(
    async (id, updatedData) => {
      let snapshot = null;
      const isoDate = new Date(updatedData.date).toISOString();

      setTransactions((prev) => {
        snapshot = prev;
        return sortByDateDesc(
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  amount: parseFloat(updatedData.amount),
                  description: updatedData.description || '',
                  date: isoDate,
                  ...(updatedData.category !== undefined ? { category: updatedData.category, category_name: updatedData.category } : {}),
                  ...(updatedData.subcategory !== undefined ? { subcategory: updatedData.subcategory, subcategory_name: updatedData.subcategory } : {}),
                  ...(updatedData.type !== undefined ? { type: updatedData.type } : {}),
                }
              : t
          )
        );
      });

      try {
        const dataToUpdate = {
          amount: parseFloat(updatedData.amount),
          description: updatedData.description || '',
          date: isoDate,
        };

        if (updatedData.category !== undefined) {
          const { category_id, subcategory_id } = await resolveCategoryIds(
            updatedData.category,
            updatedData.subcategory
          );
          dataToUpdate.category_id = category_id;
          dataToUpdate.subcategory_id = subcategory_id;
        }

        if (updatedData.type !== undefined) {
          dataToUpdate.type = updatedData.type;
        }

        const { error } = await supabase.from('transactions').update(dataToUpdate).eq('id', id);
        if (error) throw error;

        toast.success('Transaction updated.');
        playSuccessSound();
        return true;
      } catch (error) {
        if (snapshot) setTransactions(snapshot);
        console.error('Error updating transaction:', error);
        toast.error('Failed to update transaction.');
        playErrorSound();
        return false;
      }
    },
    [resolveCategoryIds]
  );

  return { transactions, addExpense, addIncome, deleteTransaction, updateTransaction, loading };
};
