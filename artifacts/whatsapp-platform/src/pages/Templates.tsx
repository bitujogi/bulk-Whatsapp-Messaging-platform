import React, { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Button, Input, Modal, Textarea, Badge } from "@/components/ui";
import { useListTemplates, useCreateTemplate, useDeleteTemplate } from "@workspace/api-client-react";
import { Plus, Trash2, Edit3, MessageSquare, PlusCircle, Link as LinkIcon, Phone } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { CreateTemplateButtonRequest, CreateTemplateButtonRequestButtonType } from "@workspace/api-client-react/src/generated/api.schemas";

export function Templates() {
  const queryClient = useQueryClient();
  const { data: templates, isLoading } = useListTemplates();
  const [isOpen, setIsOpen] = useState(false);
  
  const createMutation = useCreateTemplate({ mutation: { onSuccess: () => { setIsOpen(false); resetForm(); queryClient.invalidateQueries({ queryKey: ["/api/templates"] }); } }});
  const deleteMutation = useDeleteTemplate({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/templates"] }) }});

  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [buttons, setButtons] = useState<CreateTemplateButtonRequest[]>([]);

  const resetForm = () => { setName(""); setMessage(""); setButtons([]); };

  const handleAddButton = () => {
    setButtons([...buttons, { button_text: "", button_type: "url", button_url: "" }]);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Message Templates</h1>
            <p className="text-muted-foreground mt-1">Design rich interactive messages with buttons.</p>
          </div>
          <Button onClick={() => { resetForm(); setIsOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Create Template
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1,2,3].map(i => <div key={i} className="h-64 bg-muted rounded-2xl" />)}
          </div>
        ) : templates?.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2">
            <MessageSquare className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="text-lg font-semibold">No templates yet</h3>
            <p className="text-muted-foreground mt-1 mb-6">Create your first template to start sending rich messages.</p>
            <Button onClick={() => setIsOpen(true)}>Create Template</Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates?.map(tpl => (
              <Card key={tpl.id} className="flex flex-col h-full group hover:shadow-lg transition-all hover:border-primary/30">
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="font-semibold text-lg line-clamp-1">{tpl.name}</h3>
                    <button 
                      onClick={() => { if(confirm("Delete?")) deleteMutation.mutate({ id: tpl.id }) }}
                      className="text-muted-foreground hover:text-destructive p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="bg-muted/30 rounded-xl p-4 flex-1 text-sm whitespace-pre-wrap text-foreground/80 font-medium relative">
                    <div className="absolute top-2 left-2 w-2 h-2 rounded-full bg-primary" />
                    {tpl.message}
                  </div>
                  {tpl.buttons && tpl.buttons.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {tpl.buttons.map((btn, i) => (
                        <div key={i} className="bg-background border border-border rounded-lg p-2 text-center text-sm font-medium text-primary flex items-center justify-center gap-2">
                          {btn.button_type === 'url' ? <LinkIcon className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                          {btn.button_text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}

        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Create Template">
          <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate({ data: { name, message, buttons } }); }} className="space-y-5">
            <div className="space-y-1">
              <label className="text-sm font-medium">Template Name</label>
              <Input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Welcome Message" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium flex justify-between">
                <span>Message Body</span>
                <span className="text-xs text-muted-foreground font-normal">Supports {'{name}'}, {'{company}'}</span>
              </label>
              <Textarea required value={message} onChange={e => setMessage(e.target.value)} placeholder="Hi {name}, welcome to {company}!" rows={6} />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium">Interactive Buttons</label>
                <Button type="button" variant="outline" size="sm" onClick={handleAddButton} disabled={buttons.length >= 3}>
                  <PlusCircle className="w-4 h-4 mr-1" /> Add Button
                </Button>
              </div>
              
              {buttons.map((btn, i) => (
                <div key={i} className="flex gap-2 items-start bg-muted/20 p-3 rounded-xl border border-border/50">
                  <div className="flex-1 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Input 
                        placeholder="Button Text" required
                        value={btn.button_text} 
                        onChange={e => { const n = [...buttons]; n[i].button_text = e.target.value; setButtons(n); }} 
                      />
                      <select 
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                        value={btn.button_type}
                        onChange={e => { const n = [...buttons]; n[i].button_type = e.target.value as CreateTemplateButtonRequestButtonType; setButtons(n); }}
                      >
                        <option value="url">URL Link</option>
                        <option value="phone">Phone Number</option>
                        <option value="quick_reply">Quick Reply</option>
                      </select>
                    </div>
                    {btn.button_type !== 'quick_reply' && (
                      <Input 
                        placeholder={btn.button_type === 'url' ? "https://..." : "+1234567890"} required
                        value={btn.button_url || ""} 
                        onChange={e => { const n = [...buttons]; n[i].button_url = e.target.value; setButtons(n); }} 
                      />
                    )}
                  </div>
                  <button type="button" onClick={() => setButtons(buttons.filter((_, idx) => idx !== i))} className="p-2 text-muted-foreground hover:text-destructive mt-1">
                    <XIcon className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-4 flex justify-end gap-3 border-t border-border mt-6">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={createMutation.isPending}>Save Template</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}

function XIcon(props: any) {
  return <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinelinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>;
}
