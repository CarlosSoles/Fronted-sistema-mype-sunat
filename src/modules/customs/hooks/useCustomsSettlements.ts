import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customsDeclarationsApi } from '../services/customsDeclarationsApi';
import {
  type CustomsSettlementRecord,
  type PaySettlementPayload,
} from '../types';

export const useCustomsSettlements = (declarationId?: string) => {
  const queryClient = useQueryClient();

  const allSettlementsQuery = useQuery<CustomsSettlementRecord[]>({
    queryKey: ['customs-settlements', 'all'],
    queryFn: customsDeclarationsApi.getAllSettlements,
    staleTime: 1000 * 60 * 2,
    enabled: !declarationId,
  });

  const declarationSettlementsQuery = useQuery<CustomsSettlementRecord[]>({
    queryKey: ['customs-settlements', 'declaration', declarationId],
    queryFn: () => customsDeclarationsApi.getSettlementsByDeclaration(declarationId!),
    staleTime: 1000 * 60 * 2,
    enabled: Boolean(declarationId),
  });

  const paySettlementMutation = useMutation<
    { message: string; levante_granted: boolean },
    Error,
    { settlementId: string; payload: PaySettlementPayload }
  >({
    mutationFn: ({ settlementId, payload }) =>
      customsDeclarationsApi.paySettlement(settlementId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customs-settlements'] });
      queryClient.invalidateQueries({ queryKey: ['customs-shipments'] });
      queryClient.invalidateQueries({ queryKey: ['customs-shipment'] });
      queryClient.invalidateQueries({ queryKey: ['customs-declarations'] });
      queryClient.invalidateQueries({ queryKey: ['customs-declarations-list'] });
      queryClient.invalidateQueries({ queryKey: ['customs', 'landed-cost', 'eligible-shipments'] });
    },
  });

  const sendToPayablesMutation = useMutation<
    { payable_id: string; payable_number: string; status: string; message: string },
    Error,
    string
  >({
    mutationFn: (settlementId) => customsDeclarationsApi.sendSettlementToPayables(settlementId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customs-settlements'] });
      queryClient.invalidateQueries({ queryKey: ['customs-declarations'] });
      queryClient.invalidateQueries({ queryKey: ['customs-declarations-list'] });
      queryClient.invalidateQueries({ queryKey: ['customs-shipments'] });
      queryClient.invalidateQueries({ queryKey: ['purchases-module-list'] });
      queryClient.invalidateQueries({ queryKey: ['purchase-payables'] });
    },
  });

  const settlements = declarationId
    ? declarationSettlementsQuery.data ?? []
    : allSettlementsQuery.data ?? [];

  const isLoading = declarationId
    ? declarationSettlementsQuery.isLoading
    : allSettlementsQuery.isLoading;

  return {
    settlements,
    isLoading,
    refetch: declarationId
      ? declarationSettlementsQuery.refetch
      : allSettlementsQuery.refetch,
    paySettlement: (settlementId: string, payload: PaySettlementPayload) =>
      paySettlementMutation.mutateAsync({ settlementId, payload }),
    sendToPayables: (settlementId: string) =>
      sendToPayablesMutation.mutateAsync(settlementId),
    isPaying: paySettlementMutation.isPending || sendToPayablesMutation.isPending,
    paymentResult: paySettlementMutation.data,
    sendResult: sendToPayablesMutation.data,
  };
};
