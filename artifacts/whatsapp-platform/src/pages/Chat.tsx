import React, { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Input } from "@/components/ui";
import { useListConversations, useGetConversation, useSendChatMessage, useListWhatsappAccounts } from "@workspace/api-client-react";
import { Send, User, Search, MessageCircle } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";

export function Chat() {
  const { data: conversations } = useListConversations({ query: { refetchInterval: 5000 } });
  const { data: accounts } = useListWhatsappAccounts();
  const [activePhone, setActivePhone] = useState<string | null>(null);
  const [messageText, setMessageText] = useState("");
  
  const { data: messages, refetch: refetchMessages } = useGetConversation(activePhone || "", undefined, { query: { enabled: !!activePhone, refetchInterval: 3000 } });
  const sendMutation = useSendChatMessage({ mutation: { onSuccess: () => { setMessageText(""); refetchMessages(); } }});
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if(!messageText.trim() || !activePhone) return;
    const accountId = accounts?.find(a => a.status === 'connected')?.id;
    if(!accountId) return alert("No connected WhatsApp account available");
    
    sendMutation.mutate({
      data: {
        phone: activePhone,
        message: messageText.trim(),
        whatsapp_account_id: accountId
      }
    });
  };

  return (
    <AppLayout>
      <div className="h-[calc(100vh-8rem)] flex gap-6">
        {/* Conversations List */}
        <Card className="w-80 flex-shrink-0 flex flex-col overflow-hidden border-border/60">
          <div className="p-4 border-b border-border bg-muted/20">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                placeholder="Search chats..." 
                className="w-full h-9 pl-9 pr-4 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations?.map(conv => (
              <button
                key={conv.phone}
                onClick={() => setActivePhone(conv.phone)}
                className={cn(
                  "w-full text-left p-4 border-b border-border hover:bg-muted/30 transition-colors flex gap-3",
                  activePhone === conv.phone && "bg-primary/5 hover:bg-primary/10 border-l-4 border-l-primary"
                )}
              >
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <User className="w-6 h-6 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-1">
                    <h4 className="font-semibold text-sm truncate">{conv.contact_name || conv.phone}</h4>
                    {conv.last_message_at && <span className="text-xs text-muted-foreground">{new Date(conv.last_message_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>}
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{conv.last_message}</p>
                </div>
                {conv.unread_count > 0 && (
                  <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-[10px] font-bold text-white shrink-0 self-center">
                    {conv.unread_count}
                  </div>
                )}
              </button>
            ))}
          </div>
        </Card>

        {/* Chat Area */}
        <Card className="flex-1 flex flex-col overflow-hidden border-border/60 bg-[url('https://i.pinimg.com/originals/8c/98/99/8c98994518b575bfd8c949e91d20548b.jpg')] bg-cover bg-center">
          {/* Tint overlay for wallpaper */}
          <div className="absolute inset-0 bg-background/90 z-0 pointer-events-none" />
          
          {activePhone ? (
            <>
              {/* Chat Header */}
              <div className="h-16 border-b border-border bg-card/95 backdrop-blur-md px-6 flex items-center gap-4 z-10">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                  <User className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold">{conversations?.find(c => c.phone === activePhone)?.contact_name || activePhone}</h3>
                  <p className="text-xs text-muted-foreground font-mono">{activePhone}</p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 z-10 relative">
                {messages?.map(msg => {
                  const isOutbound = msg.direction === 'outbound';
                  return (
                    <div key={msg.id} className={cn("flex", isOutbound ? "justify-end" : "justify-start")}>
                      <div className={cn(
                        "max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm relative",
                        isOutbound 
                          ? "bg-primary text-primary-foreground rounded-tr-sm" 
                          : "bg-card text-foreground border border-border rounded-tl-sm"
                      )}>
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                        <div className={cn(
                          "text-[10px] mt-1 text-right",
                          isOutbound ? "text-primary-foreground/70" : "text-muted-foreground"
                        )}>
                          {new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <div className="p-4 bg-card/95 backdrop-blur-md border-t border-border z-10">
                <form onSubmit={handleSend} className="flex gap-2 items-end">
                  <Input 
                    placeholder="Type a message..." 
                    className="flex-1 rounded-full h-12 bg-muted/50 border-transparent focus-visible:border-primary"
                    value={messageText}
                    onChange={e => setMessageText(e.target.value)}
                  />
                  <button 
                    type="submit" 
                    disabled={!messageText.trim() || sendMutation.isPending}
                    className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm shrink-0"
                  >
                    <Send className="w-5 h-5 ml-1" />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center z-10">
              <div className="text-center bg-card/80 p-8 rounded-2xl backdrop-blur-sm border border-border/50 shadow-sm">
                <MessageCircle className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-xl font-display font-semibold text-foreground">WaSaaS Web</h3>
                <p className="text-muted-foreground mt-2 text-sm max-w-xs">Select a conversation from the left to start messaging.</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
