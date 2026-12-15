export function webEvent(event: string, props: Record<string, unknown>) {
  return !/^(tx_|wallet_|contract_|transaction_|\$identify$|\$create_alias$)/i.test(event) &&
    props.interaction_type !== 'contract' && props.tx_hash == null && props.original_tx_hash == null;
}

export function stripChainFields(props: Record<string,unknown>) {
  for (const key of ['chain_id','builder_code','connector','tx_hash','original_tx_hash']) delete props[key];
}
