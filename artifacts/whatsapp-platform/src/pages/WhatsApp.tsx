import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Button, Input, Modal, Badge } from "@/components/ui";
import { useListWhatsappAccounts, useCreateWhatsappAccount, useDisconnectWhatsapp, useGetWhatsappQR, useGetWhatsappStatus } from "@workspace/api-client-react";
import { Smartphone, Plus, RefreshCw, Trash2, ShieldCheck, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatDate } from "@/lib/utils";

// Separate component to handle polling for a specific account QR
function QRPane({ accountId, onClose }: { accountId: number, onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: qrData, isLoading: qrLoading } = useGetWhatsappQR(accountId, { query: { refetchInterval: 5000 } });
  const { data: statusData } = useGetWhatsappStatus(accountId, { query: { refetchInterval: 3000 } });

  useEffect(() => {
    if (statusData?.status === 'connected') {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] });
      onClose();
    }
  }, [statusData?.status, onClose, queryClient]);

  return (
    <div className="text-center p-6 flex flex-col items-center">
      <Smartphone className="w-12 h-12 text-primary mb-4" />
      <h3 className="text-xl font-bold mb-2 font-display">Scan to Connect</h3>
      <p className="text-muted-foreground text-sm mb-6 max-w-sm">
        Open WhatsApp on your phone, go to Settings &gt; Linked Devices, and scan this QR code.
      </p>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-border inline-block min-w-[250px] min-h-[250px] flex items-center justify-center">
        {qrLoading ? (
          <div className="flex flex-col items-center text-muted-foreground">
            <RefreshCw className="w-8 h-8 animate-spin mb-2" />
            <p className="text-sm">Generating QR...</p>
          </div>
        ) : qrData?.qr_code ? (
           <img src={qrData.qr_code.startsWith('data:') ? qrData.qr_code : `data:image/png;base64,${qrData.qr_code}`} alt="QR Code" className="w-64 h-64" />
        ) : (
          <div className="text-destructive flex flex-col items-center">
            <AlertCircle className="w-8 h-8 mb-2" />
            <p className="text-sm">Failed to load QR</p>
          </div>
        )}
      </div>
      
      <div className="mt-8 flex items-center gap-2 text-sm font-medium">
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        Waiting for connection...
      </div>
    </div>
  );
}

export function WhatsApp() {
  const queryClient = useQueryClient();
  const { data: accounts, isLoading } = useListWhatsappAccounts();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [sessionName, setSessionName] = useState("");
  const [activeQrAccount, setActiveQrAccount] = useState<number | null>(null);

  const createMutation = useCreateWhatsappAccount({ 
    mutation: { 
      onSuccess: (data) => { 
        setIsAddOpen(false); 
        setSessionName("");
        setActiveQrAccount(data.id);
        queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] });
      } 
    }
  });

  const disconnectMutation = useDisconnectWhatsapp({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] }) }});

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">WhatsApp Accounts</h1>
            <p className="text-muted-foreground mt-1">Connect numbers to send and receive messages.</p>
          </div>
          <Button onClick={() => setIsAddOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Add Number
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
            <div className="h-48 bg-muted rounded-2xl" />
          </div>
        ) : accounts?.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2">
            <Smartphone className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="text-lg font-semibold">No devices connected</h3>
            <p className="text-muted-foreground mt-1 mb-6">Link your first WhatsApp account to get started.</p>
            <Button onClick={() => setIsAddOpen(true)}>Connect Device</Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {accounts?.map(acc => (
              <Card key={acc.id} className="relative overflow-hidden group">
                <div className={`h-2 w-full absolute top-0 left-0 ${acc.status === 'connected' ? 'bg-primary' : acc.status === 'error' ? 'bg-destructive' : 'bg-amber-500'}`} />
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-semibold text-lg font-display">{acc.session_name}</h3>
                      <p className="text-sm font-mono text-muted-foreground mt-1">{acc.phone_number || "Number hidden"}</p>
                    </div>
                    {acc.status === 'connected' ? 
                      <ShieldCheck className="w-6 h-6 text-primary" /> : 
                      <Smartphone className="w-6 h-6 text-muted-foreground" />
                    }
                  </div>
                  
                  <div className="flex items-center gap-3 mb-6">
                    <Badge variant={acc.status === 'connected' ? 'success' : acc.status === 'error' ? 'danger' : 'warning'} className="capitalize">
                      {acc.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">Added {formatDate(acc.created_at)}</span>
                  </div>

                  <div className="flex gap-3">
                    {acc.status !== 'connected' && (
                      <Button variant="secondary" className="flex-1" onClick={() => setActiveQrAccount(acc.id)}>
                        Show QR
                      </Button>
                    )}
                    <Button 
                      variant={acc.status === 'connected' ? "danger" : "outline"}
                      className={acc.status === 'connected' ? "flex-1" : ""}
                      onClick={() => { if(confirm("Disconnect this device?")) disconnectMutation.mutate({ id: acc.id }) }}
                      isLoading={disconnectMutation.isPending}
                    >
                      {acc.status === 'connected' ? "Disconnect" : <Trash2 className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add WhatsApp Number">
          <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate({ data: { session_name: sessionName } }); }} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Session Name</label>
              <Input required value={sessionName} onChange={e => setSessionName(e.target.value)} placeholder="e.g. Sales Team Line" />
              <p className="text-xs text-muted-foreground mt-2">After creation, you will need to scan a QR code with the WhatsApp app on your phone.</p>
            </div>
            <div className="pt-4 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={createMutation.isPending}>Continue</Button>
            </div>
          </form>
        </Modal>

        <Modal isOpen={!!activeQrAccount} onClose={() => setActiveQrAccount(null)} title="Link Device">
          {activeQrAccount && <QRPane accountId={activeQrAccount} onClose={() => setActiveQrAccount(null)} />}
        </Modal>
      </div>
    </AppLayout>
  );
}
