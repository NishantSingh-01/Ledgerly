export interface Account {
    id: string;
    user_id: string | null;
    account_type: string;
    currency: string;
}
export interface TransferDetails {
    id: string;
    from_account: string;
    to_account: string;
    amount: string;
    currency: string;
    status: string;
    reversal_of_transfer_id: string | null;
    created_at: Date;
    sender: {
        id: string;
        account_type: string;
    };
    receiver: {
        id: string;
        account_type: string;
    };
}
export interface LedgerEntry {
    id: string;
    account_id: string;
    direction: "DEBIT" | "CREDIT";
    amount: string;
    sequence_number: number;
    created_at: Date;
}
export interface TransferListItem {
    id: string;
    from_account: string;
    to_account: string;
    amount: string;
    currency: string;
    status: string;
    reversal_of_transfer_id: string | null;
    created_at: Date;
    sender: {
        id: string;
        account_type: string;
    };
    receiver: {
        id: string;
        account_type: string;
    };
}

export interface TransferForReversal {
    id: string;
    from_account: string;
    to_account: string;
    amount: string;
    currency: string;
    status: string;
    reversal_of_transfer_id: string | null;
}
export interface TransferRequest {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    currency: string;
}