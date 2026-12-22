import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import toast from 'react-hot-toast';
import { playSuccessSound, playErrorSound } from '../utils/sounds';
import { readCache, writeCache } from '../utils/cache';

export const DEFAULT_WALLET_ID = '__default_nsb_savings__';

export const DEFAULT_WALLET = {
  id: DEFAULT_WALLET_ID,
  name: 'NSB Savings',
  bank_name: 'NSB',
  account_number: '',
  account_type: 'Savings',
  color: 'emerald',
  notes: 'Default wallet for existing savings records',
  is_active: true,
  isFallback: true,
};

const isMissingTableError = (err) => {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
};

export const useWallets = (user) => {
  const userId = user?.id || null;
  const [wallets, setWallets] = useState(() =>
    userId ? readCache('wallets', userId, [DEFAULT_WALLET]) : [DEFAULT_WALLET]
  );
  const [loading, setLoading] = useState(() => {
    if (!userId) return true;
    return readCache('wallets', userId, null) === null;
  });
  const [schemaReady, setSchemaReady] = useState(true);

  useEffect(() => {
    if (userId && !loading && schemaReady) {
      writeCache('wallets', userId, wallets);
    }
  }, [wallets, userId, loading, schemaReady]);

  const fetchWallets = useCallback(async () => {
    if (!user) {
      setWallets([DEFAULT_WALLET]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('wallets')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        if (isMissingTableError(error)) {
          setSchemaReady(false);
          setWallets([DEFAULT_WALLET]);
          return;
        }
        throw error;
      }

      setSchemaReady(true);
      const next = data && data.length > 0 ? data : [DEFAULT_WALLET];
      setWallets(next);
      writeCache('wallets', user.id, next);
    } catch (err) {
      console.error('Error fetching wallets:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchWallets();

    if (!user) return;

    // Incremental realtime patching directly from payload
    const channel = supabase
      .channel('wallets-channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wallets' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setWallets((prev) => {
                const next = prev.filter((w) => w.id !== deletedId);
                return next.length > 0 ? next : [DEFAULT_WALLET];
              });
            }
            return;
          }

          if (payload.new) {
            setSchemaReady(true);
            setWallets((prev) => {
              const base = prev.filter((w) => !w.isFallback);
              const exists = base.some((w) => w.id === payload.new.id);
              return exists
                ? base.map((w) => (w.id === payload.new.id ? payload.new : w))
                : [...base, payload.new];
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchWallets]);

  const addWallet = useCallback(
    async (walletData) => {
      if (!schemaReady) {
        toast.error('Please run the wallets SQL migration in Supabase first.');
        playErrorSound();
        return null;
      }

      const name = String(walletData.name || '').trim();
      if (!name) {
        toast.error('Wallet name is required.');
        return null;
      }

      try {
        const { data, error } = await supabase
          .from('wallets')
          .insert([
            {
              name,
              bank_name: String(walletData.bank_name || '').trim(),
              account_number: String(walletData.account_number || '').trim(),
              account_type: walletData.account_type || 'Savings',
              color: walletData.color || 'emerald',
              notes: String(walletData.notes || '').trim(),
              is_active: true,
            },
          ])
          .select()
          .single();

        if (error) throw error;

        setWallets((prev) => {
          const base = prev.filter((w) => !w.isFallback && w.id !== data.id);
          return [...base, data];
        });
        toast.success(`Wallet "${name}" added!`);
        playSuccessSound();
        return data;
      } catch (err) {
        console.error('Error adding wallet:', err);
        const msg = String(err?.message || '').toLowerCase();
        if (err?.code === '23505' || msg.includes('duplicate')) {
          toast.error('A wallet with that name already exists.');
        } else {
          toast.error('Failed to add wallet.');
        }
        playErrorSound();
        return null;
      }
    },
    [schemaReady]
  );

  const updateWallet = useCallback(
    async (id, updates) => {
      if (!schemaReady || !id || id === DEFAULT_WALLET_ID) {
        toast.error('Please run the wallets SQL migration in Supabase first.');
        return false;
      }

      let snapshot = null;
      setWallets((prev) => {
        snapshot = prev;
        return prev.map((w) => (w.id === id ? { ...w, ...updates } : w));
      });

      try {
        const payload = { updated_at: new Date().toISOString() };
        if (updates.name !== undefined) payload.name = String(updates.name).trim();
        if (updates.bank_name !== undefined) payload.bank_name = String(updates.bank_name).trim();
        if (updates.account_number !== undefined)
          payload.account_number = String(updates.account_number).trim();
        if (updates.account_type !== undefined) payload.account_type = updates.account_type;
        if (updates.color !== undefined) payload.color = updates.color;
        if (updates.notes !== undefined) payload.notes = String(updates.notes).trim();
        if (updates.is_active !== undefined) payload.is_active = Boolean(updates.is_active);

        const { data, error } = await supabase
          .from('wallets')
          .update(payload)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;

        setWallets((prev) => prev.map((w) => (w.id === id ? data : w)));
        toast.success('Wallet updated!');
        playSuccessSound();
        return true;
      } catch (err) {
        if (snapshot) setWallets(snapshot);
        console.error('Error updating wallet:', err);
        toast.error('Failed to update wallet.');
        playErrorSound();
        return false;
      }
    },
    [schemaReady]
  );

  const deleteWallet = useCallback(
    async (id) => {
      if (!schemaReady || !id || id === DEFAULT_WALLET_ID) {
        toast.error('Default wallet cannot be deleted before migration.');
        return false;
      }

      let snapshot = null;
      setWallets((prev) => {
        snapshot = prev;
        return prev.filter((w) => w.id !== id);
      });

      try {
        const { error } = await supabase.from('wallets').delete().eq('id', id);
        if (error) throw error;

        toast.success('Wallet deleted.');
        playSuccessSound();
        return true;
      } catch (err) {
        if (snapshot) setWallets(snapshot);
        console.error('Error deleting wallet:', err);
        toast.error('Failed to delete wallet.');
        playErrorSound();
        return false;
      }
    },
    [schemaReady]
  );

  return {
    wallets,
    loading,
    schemaReady,
    addWallet,
    updateWallet,
    deleteWallet,
    refetchWallets: fetchWallets,
  };
};
