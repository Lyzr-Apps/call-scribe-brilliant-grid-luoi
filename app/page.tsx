'use client'

import React, { useState, useCallback, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { copyToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  HiOutlineDocumentText,
  HiOutlineUsers,
  HiOutlineClipboardDocumentList,
  HiOutlineCog6Tooth,
  HiOutlineClipboard,
  HiOutlineCheck,
  HiOutlineXMark,
  HiOutlineArrowUpTray,
  HiOutlineMagnifyingGlass,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineBolt,
  HiOutlineArrowPath,
} from 'react-icons/hi2'
import { FiCopy, FiDownload, FiFilter, FiExternalLink } from 'react-icons/fi'
import { BiCheckCircle, BiXCircle } from 'react-icons/bi'

// ---- Constants ----
const CONTACT_AGENT_ID = '699fd83d1b9c208ae6631337'
const ACTION_ITEM_AGENT_ID = '699fd82c59ac0da4094a9ff0'

// ---- TypeScript Interfaces ----
interface Contact {
  name: string
  email: string
  phone: string
  title: string
  company: string
  region: string
  role: string
}

interface ActionItem {
  id: string
  description: string
  owner: string
  due_date: string
  priority: number
  context: string
  status: string
  approval?: 'pending' | 'approved' | 'rejected'
}

interface MeetingRecord {
  id: string
  meeting_title: string
  meeting_date: string
  total_attendees: number
  summary: string
  status: 'processing' | 'completed' | 'error'
  type: 'contacts' | 'actions' | 'both'
  timestamp: string
}

interface CRMSettings {
  crmType: string
  apiEndpoint: string
  apiKey: string
  fieldMappings: { source: string; target: string }[]
  autoExport: boolean
  exportScope: 'contacts' | 'actions' | 'both'
}

// ---- Priority Helpers ----
function getPriorityColor(priority: number): string {
  if (priority === 0) return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (priority === 1) return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
  if (priority === 2) return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  if (priority === 3) return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  if (priority === 4) return 'bg-green-500/20 text-green-400 border-green-500/30'
  return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
}

function getPriorityLabel(priority: number): string {
  if (priority === 0) return 'Urgent'
  if (priority === 1) return 'High'
  if (priority === 2) return 'Medium-High'
  if (priority === 3) return 'Medium'
  if (priority === 4) return 'Low'
  return 'Minimal'
}

// ---- Error Boundary ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- Sidebar Nav Item ----
function NavItem({
  icon,
  label,
  active,
  onClick,
  badge,
}: {
  icon: React.ReactNode
  label: string
  active: boolean
  onClick: () => void
  badge?: number
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
        active
          ? 'bg-primary/15 text-primary border border-primary/20'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground border border-transparent'
      )}
    >
      <span className="flex-shrink-0">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span
          className={cn(
            'text-xs rounded-full px-2 py-0.5 font-medium',
            active ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
          )}
        >
          {badge}
        </span>
      )}
    </button>
  )
}

// ---- Status Banner ----
function StatusBanner({
  message,
  type,
  onDismiss,
}: {
  message: string
  type: 'success' | 'error' | 'info'
  onDismiss: () => void
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-3 rounded-lg text-sm mb-4 border',
        type === 'success' && 'bg-green-500/10 border-green-500/20 text-green-400',
        type === 'error' && 'bg-red-500/10 border-red-500/20 text-red-400',
        type === 'info' && 'bg-blue-500/10 border-blue-500/20 text-blue-400'
      )}
    >
      {type === 'success' && <BiCheckCircle className="w-4 h-4 flex-shrink-0" />}
      {type === 'error' && <BiXCircle className="w-4 h-4 flex-shrink-0" />}
      {type === 'info' && <HiOutlineBolt className="w-4 h-4 flex-shrink-0" />}
      <span className="flex-1">{message}</span>
      <button onClick={onDismiss} className="flex-shrink-0 hover:opacity-70">
        <HiOutlineXMark className="w-4 h-4" />
      </button>
    </div>
  )
}

// ---- Loading Skeleton ----
function ProcessingSkeleton({ label }: { label?: string }) {
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center gap-3">
        <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <p className="text-sm text-muted-foreground">{label || 'Processing transcript with AI agent...'}</p>
      </div>
      <Skeleton className="h-4 w-3/4 bg-muted" />
      <Skeleton className="h-4 w-1/2 bg-muted" />
      <Skeleton className="h-4 w-5/6 bg-muted" />
      <div className="grid grid-cols-2 gap-4 mt-4">
        <Skeleton className="h-20 rounded-lg bg-muted" />
        <Skeleton className="h-20 rounded-lg bg-muted" />
      </div>
    </div>
  )
}

// ---- Dashboard Screen ----
function DashboardScreen({
  transcript,
  setTranscript,
  isProcessingContacts,
  isProcessingActions,
  onProcessTranscript,
  onExtractActions,
  meetings,
  onFileUpload,
  activeAgentId,
}: {
  transcript: string
  setTranscript: (v: string) => void
  isProcessingContacts: boolean
  isProcessingActions: boolean
  onProcessTranscript: () => void
  onExtractActions: () => void
  meetings: MeetingRecord[]
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  activeAgentId: string | null
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file && (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md'))) {
        const reader = new FileReader()
        reader.onload = (ev) => {
          const text = ev.target?.result
          if (typeof text === 'string') setTranscript(text)
        }
        reader.readAsText(file)
      }
    },
    [setTranscript]
  )

  const isProcessing = isProcessingContacts || isProcessingActions

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Left: Transcript Input */}
      <div className="lg:col-span-3 space-y-5">
        <Card className="bg-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold tracking-tight flex items-center gap-2">
              <HiOutlineDocumentText className="w-5 h-5 text-primary" />
              Transcript Input
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Paste your meeting transcript or notes below to extract contacts and action items.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="transcript" className="text-sm font-medium mb-1.5 block text-foreground/80">
                Meeting Transcript
              </Label>
              <Textarea
                id="transcript"
                placeholder="Paste your meeting transcript here... Include participant names, discussed topics, and any commitments or tasks mentioned."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="min-h-[240px] resize-y bg-background border-border rounded-lg text-sm leading-relaxed placeholder:text-muted-foreground/50"
              />
            </div>

            {/* File Upload Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragOver(true)
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                'border border-dashed rounded-lg p-5 text-center transition-all duration-200 cursor-pointer',
                isDragOver
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/40 hover:bg-accent/30'
              )}
              onClick={() => fileInputRef.current?.click()}
            >
              <HiOutlineArrowUpTray className="w-5 h-5 mx-auto mb-1.5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Drop a transcript file or click to browse</p>
              <p className="text-xs text-muted-foreground/50 mt-0.5">.txt, .md files</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md"
                className="hidden"
                onChange={onFileUpload}
              />
            </div>

            <Separator className="bg-border/50" />

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={onExtractActions}
                disabled={!transcript.trim() || isProcessing}
                className="flex-1 rounded-lg h-11 text-sm font-medium bg-primary hover:bg-primary/90"
              >
                {isProcessingActions ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin mr-2" />
                    Extracting Actions...
                  </>
                ) : (
                  <>
                    <HiOutlineBolt className="w-4 h-4 mr-2" />
                    Extract Action Items
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                onClick={onProcessTranscript}
                disabled={!transcript.trim() || isProcessing}
                className="flex-1 rounded-lg h-11 text-sm font-medium"
              >
                {isProcessingContacts ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-foreground/60 border-t-transparent animate-spin mr-2" />
                    Extracting Contacts...
                  </>
                ) : (
                  <>
                    <HiOutlineUsers className="w-4 h-4 mr-2" />
                    Extract Contacts
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Processing Indicator */}
        {isProcessing && (
          <Card className="bg-card border-border/50">
            <CardContent className="pt-4">
              <ProcessingSkeleton
                label={
                  isProcessingActions
                    ? 'Analyzing transcript for action items, owners, and priorities...'
                    : 'Extracting attendee contacts from transcript...'
                }
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: Recent History + Status */}
      <div className="lg:col-span-2 space-y-5">
        <Card className="bg-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold tracking-tight">Processing History</CardTitle>
          </CardHeader>
          <CardContent>
            {meetings.length === 0 ? (
              <div className="text-center py-10">
                <HiOutlineDocumentText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No transcripts processed yet</p>
                <p className="text-xs text-muted-foreground/50 mt-1">
                  Paste a transcript and extract action items to begin
                </p>
              </div>
            ) : (
              <ScrollArea className="max-h-[380px]">
                <div className="space-y-2.5">
                  {meetings.map((meeting) => (
                    <div
                      key={meeting.id}
                      className="p-3 rounded-lg border border-border/40 bg-accent/20 hover:bg-accent/40 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className="text-sm font-medium leading-tight truncate">
                          {meeting.meeting_title || 'Untitled Meeting'}
                        </h4>
                        <Badge
                          variant={
                            meeting.status === 'completed'
                              ? 'default'
                              : meeting.status === 'error'
                                ? 'destructive'
                                : 'secondary'
                          }
                          className="text-xs flex-shrink-0"
                        >
                          {meeting.status === 'completed'
                            ? 'Done'
                            : meeting.status === 'processing'
                              ? 'Processing'
                              : 'Error'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-1">{meeting.meeting_date || 'No date'}</p>
                      {meeting.summary && (
                        <p className="text-xs text-muted-foreground/70 line-clamp-2">{meeting.summary}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5">
                        <Badge variant="outline" className="text-xs border-border/40">
                          {meeting.type === 'actions' ? 'Action Items' : meeting.type === 'contacts' ? 'Contacts' : 'Both'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Agent Status */}
        <Card className="bg-card border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold tracking-tight text-muted-foreground">
              Agent Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-accent/20 border border-border/30">
              <div
                className={cn(
                  'w-2 h-2 rounded-full flex-shrink-0',
                  activeAgentId === ACTION_ITEM_AGENT_ID
                    ? 'bg-primary animate-pulse'
                    : 'bg-muted-foreground/30'
                )}
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">Action Item Agent</p>
                <p className="text-xs text-muted-foreground/60 truncate">Extracts tasks and priorities</p>
              </div>
              {activeAgentId === ACTION_ITEM_AGENT_ID && (
                <Badge className="text-xs bg-primary/15 text-primary border-primary/20">Active</Badge>
              )}
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-accent/20 border border-border/30">
              <div
                className={cn(
                  'w-2 h-2 rounded-full flex-shrink-0',
                  activeAgentId === CONTACT_AGENT_ID
                    ? 'bg-primary animate-pulse'
                    : 'bg-muted-foreground/30'
                )}
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">Contact Extraction Agent</p>
                <p className="text-xs text-muted-foreground/60 truncate">Extracts attendee details</p>
              </div>
              {activeAgentId === CONTACT_AGENT_ID && (
                <Badge className="text-xs bg-primary/15 text-primary border-primary/20">Active</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---- Contacts Screen ----
function ContactsScreen({
  contacts,
  searchQuery,
  setSearchQuery,
  copiedIndex,
  onCopyContact,
  onCopyAll,
  onExportCRM,
}: {
  contacts: Contact[]
  searchQuery: string
  setSearchQuery: (v: string) => void
  copiedIndex: number | null
  onCopyContact: (contact: Contact, index: number) => void
  onCopyAll: () => void
  onExportCRM: () => void
}) {
  const filtered = contacts.filter((c) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      (c.name ?? '').toLowerCase().includes(q) ||
      (c.email ?? '').toLowerCase().includes(q) ||
      (c.company ?? '').toLowerCase().includes(q) ||
      (c.title ?? '').toLowerCase().includes(q) ||
      (c.region ?? '').toLowerCase().includes(q) ||
      (c.role ?? '').toLowerCase().includes(q)
    )
  })

  if (contacts.length === 0) {
    return (
      <Card className="bg-card border-border/50">
        <CardContent className="py-16 text-center">
          <HiOutlineUsers className="w-12 h-12 mx-auto mb-4 text-muted-foreground/20" />
          <h3 className="text-base font-medium mb-1">No contacts extracted yet</h3>
          <p className="text-sm text-muted-foreground">
            Process a transcript to begin extracting contact information.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-card border-border/50">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-semibold tracking-tight">Extracted Contacts</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              {contacts.length} contact{contacts.length !== 1 ? 's' : ''} found
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg text-xs border-border/50"
              onClick={onCopyAll}
            >
              <FiCopy className="w-3.5 h-3.5 mr-1.5" />
              Copy All
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg text-xs border-border/50"
              onClick={onExportCRM}
            >
              <FiDownload className="w-3.5 h-3.5 mr-1.5" />
              Export to CRM
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="relative mb-4">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 rounded-lg bg-background text-sm border-border/50"
          />
        </div>

        <div className="border border-border/40 rounded-lg overflow-hidden">
          <ScrollArea className="max-h-[520px]">
            <Table>
              <TableHeader>
                <TableRow className="bg-accent/30 border-border/30">
                  <TableHead className="text-xs font-semibold text-muted-foreground">Name</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Email</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground hidden md:table-cell">
                    Phone
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground hidden lg:table-cell">
                    Title
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground hidden lg:table-cell">
                    Company
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground hidden xl:table-cell">
                    Region
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground hidden xl:table-cell">
                    Role
                  </TableHead>
                  <TableHead className="text-xs font-semibold w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((contact, idx) => (
                  <TableRow key={idx} className="hover:bg-accent/20 transition-colors border-border/20">
                    <TableCell className="text-sm font-medium select-all">{contact.name ?? '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all">
                      {contact.email ?? '-'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden md:table-cell">
                      {contact.phone ?? '-'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden lg:table-cell">
                      {contact.title ?? '-'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden lg:table-cell">
                      {contact.company ?? '-'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground select-all hidden xl:table-cell">
                      {contact.region ?? '-'}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">
                      <Badge variant="outline" className="text-xs border-border/40">
                        {contact.role ?? '-'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              onClick={() => onCopyContact(contact, idx)}
                            >
                              {copiedIndex === idx ? (
                                <HiOutlineCheck className="w-3.5 h-3.5 text-green-400" />
                              ) : (
                                <HiOutlineClipboard className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">Copy contact</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </div>
        {filtered.length === 0 && searchQuery.trim() && (
          <p className="text-center text-sm text-muted-foreground py-6">No contacts match your search.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---- Action Items Screen ----
function ActionItemsScreen({
  actionItems,
  setActionItems,
  filterStatus,
  setFilterStatus,
  sortOrder,
  setSortOrder,
  onBulkApprove,
  onBulkReject,
}: {
  actionItems: ActionItem[]
  setActionItems: React.Dispatch<React.SetStateAction<ActionItem[]>>
  filterStatus: string
  setFilterStatus: (v: string) => void
  sortOrder: string
  setSortOrder: (v: string) => void
  onBulkApprove: () => void
  onBulkReject: () => void
}) {
  const [expandedContexts, setExpandedContexts] = useState<Set<string>>(new Set())

  const toggleContext = (id: string) => {
    setExpandedContexts((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleApproval = (id: string, approval: 'approved' | 'rejected') => {
    setActionItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, approval: item.approval === approval ? 'pending' : approval }
        }
        return item
      })
    )
  }

  const handlePriorityChange = (id: string, newPriority: number) => {
    setActionItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, priority: newPriority } : item))
    )
  }

  const filtered = actionItems.filter((item) => {
    if (filterStatus === 'all') return true
    return item.approval === filterStatus
  })

  const sorted = [...filtered].sort((a, b) => {
    if (sortOrder === 'priority-asc') return a.priority - b.priority
    if (sortOrder === 'priority-desc') return b.priority - a.priority
    return 0
  })

  const approvedCount = actionItems.filter((i) => i.approval === 'approved').length
  const rejectedCount = actionItems.filter((i) => i.approval === 'rejected').length
  const pendingCount = actionItems.filter((i) => !i.approval || i.approval === 'pending').length

  if (actionItems.length === 0) {
    return (
      <Card className="bg-card border-border/50">
        <CardContent className="py-16 text-center">
          <HiOutlineClipboardDocumentList className="w-12 h-12 mx-auto mb-4 text-muted-foreground/20" />
          <h3 className="text-base font-medium mb-1">No action items yet</h3>
          <p className="text-sm text-muted-foreground">
            Extract action items from a transcript on the Dashboard.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="bg-card border-border/50">
          <CardContent className="py-3 px-4 text-center">
            <p className="text-2xl font-bold text-yellow-400">{pendingCount}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Pending</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border/50">
          <CardContent className="py-3 px-4 text-center">
            <p className="text-2xl font-bold text-green-400">{approvedCount}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Approved</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border/50">
          <CardContent className="py-3 px-4 text-center">
            <p className="text-2xl font-bold text-red-400">{rejectedCount}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Rejected</p>
          </CardContent>
        </Card>
      </div>

      {/* Toolbar */}
      <Card className="bg-card border-border/50">
        <CardContent className="py-3 px-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <FiFilter className="w-3.5 h-3.5 text-muted-foreground" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[130px] h-8 rounded-lg text-xs bg-background border-border/50">
                  <SelectValue placeholder="Filter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Items</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortOrder} onValueChange={setSortOrder}>
                <SelectTrigger className="w-[160px] h-8 rounded-lg text-xs bg-background border-border/50">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="priority-asc">Priority: High to Low</SelectItem>
                  <SelectItem value="priority-desc">Priority: Low to High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-xs h-8 border-border/50"
                onClick={onBulkApprove}
              >
                <BiCheckCircle className="w-3.5 h-3.5 mr-1.5 text-green-400" />
                Approve All
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-xs h-8 border-border/50"
                onClick={onBulkReject}
              >
                <BiXCircle className="w-3.5 h-3.5 mr-1.5 text-red-400" />
                Reject All
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Item Cards */}
      <ScrollArea className="max-h-[600px]">
        <div className="space-y-3">
          {sorted.map((item) => {
            const isExpanded = expandedContexts.has(item.id)
            return (
              <Card
                key={item.id}
                className={cn(
                  'bg-card border-border/50 transition-all duration-200 hover:border-border/80',
                  item.approval === 'approved' && 'border-green-500/30 bg-green-500/5',
                  item.approval === 'rejected' && 'border-red-500/30 bg-red-500/5'
                )}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-sm font-medium leading-snug">{item.description ?? 'No description'}</p>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <Badge variant="outline" className="text-xs border-border/40">
                          {item.owner ?? 'Unassigned'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Due: {item.due_date ?? 'No date'}
                        </span>
                        <Badge className={cn('text-xs border', getPriorityColor(item.priority ?? 5))}>
                          {getPriorityLabel(item.priority ?? 5)}
                        </Badge>
                        {item.approval && item.approval !== 'pending' && (
                          <Badge
                            className={cn(
                              'text-xs',
                              item.approval === 'approved'
                                ? 'bg-green-500/15 text-green-400 border-green-500/20'
                                : 'bg-red-500/15 text-red-400 border-red-500/20'
                            )}
                          >
                            {item.approval === 'approved' ? 'Approved' : 'Rejected'}
                          </Badge>
                        )}
                      </div>

                      {item.context && (
                        <div>
                          <button
                            onClick={() => toggleContext(item.id)}
                            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {isExpanded ? (
                              <HiOutlineChevronUp className="w-3 h-3" />
                            ) : (
                              <HiOutlineChevronDown className="w-3 h-3" />
                            )}
                            Context
                          </button>
                          {isExpanded && (
                            <div className="mt-1.5 p-2.5 rounded-lg bg-accent/30 border border-border/20">
                              <p className="text-xs text-muted-foreground italic leading-relaxed">
                                &ldquo;{item.context}&rdquo;
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right Controls */}
                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">P:</span>
                        <Input
                          type="number"
                          min={0}
                          max={5}
                          value={item.priority ?? 0}
                          onChange={(e) =>
                            handlePriorityChange(
                              item.id,
                              Math.min(5, Math.max(0, parseInt(e.target.value) || 0))
                            )
                          }
                          className="w-14 h-7 text-xs text-center rounded-lg bg-background border-border/50"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant={item.approval === 'approved' ? 'default' : 'outline'}
                                size="sm"
                                className={cn(
                                  'h-7 w-7 p-0 rounded-lg',
                                  item.approval === 'approved'
                                    ? 'bg-green-600 hover:bg-green-700 border-green-600'
                                    : 'border-border/50'
                                )}
                                onClick={() => handleApproval(item.id, 'approved')}
                              >
                                <HiOutlineCheck className="w-3.5 h-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="text-xs">Approve</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant={item.approval === 'rejected' ? 'destructive' : 'outline'}
                                size="sm"
                                className={cn(
                                  'h-7 w-7 p-0 rounded-lg',
                                  item.approval !== 'rejected' && 'border-border/50'
                                )}
                                onClick={() => handleApproval(item.id, 'rejected')}
                              >
                                <HiOutlineXMark className="w-3.5 h-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="text-xs">Reject</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollArea>

      {sorted.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-6">No items match the selected filter.</p>
      )}
    </div>
  )
}

// ---- Settings Screen ----
function SettingsScreen({
  settings,
  setSettings,
  onSave,
  settingsSaved,
}: {
  settings: CRMSettings
  setSettings: React.Dispatch<React.SetStateAction<CRMSettings>>
  onSave: () => void
  settingsSaved: boolean
}) {
  const defaultMappings: { source: string; target: string }[] = [
    { source: 'name', target: 'Full Name' },
    { source: 'email', target: 'Email Address' },
    { source: 'phone', target: 'Phone Number' },
    { source: 'title', target: 'Job Title' },
    { source: 'company', target: 'Company Name' },
    { source: 'region', target: 'Region' },
    { source: 'role', target: 'Contact Role' },
  ]

  const mappings =
    Array.isArray(settings.fieldMappings) && settings.fieldMappings.length > 0
      ? settings.fieldMappings
      : defaultMappings

  return (
    <div className="space-y-5 max-w-3xl">
      {/* CRM Configuration */}
      <Card className="bg-card border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold tracking-tight">CRM Configuration</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Configure your CRM integration for exporting contacts and action items.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="crm-type" className="text-sm font-medium mb-1.5 block">
              CRM Type
            </Label>
            <Select
              value={settings.crmType}
              onValueChange={(v) => setSettings((prev) => ({ ...prev, crmType: v }))}
            >
              <SelectTrigger className="rounded-lg text-sm bg-background border-border/50">
                <SelectValue placeholder="Select CRM" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hubspot">HubSpot</SelectItem>
                <SelectItem value="salesforce">Salesforce</SelectItem>
                <SelectItem value="custom">Custom API</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="api-endpoint" className="text-sm font-medium mb-1.5 block">
              API Endpoint
            </Label>
            <Input
              id="api-endpoint"
              placeholder="https://api.yourcrm.com/v1/contacts"
              value={settings.apiEndpoint}
              onChange={(e) => setSettings((prev) => ({ ...prev, apiEndpoint: e.target.value }))}
              className="rounded-lg text-sm bg-background border-border/50"
            />
          </div>

          <div>
            <Label htmlFor="api-key" className="text-sm font-medium mb-1.5 block">
              API Key / Auth Token
            </Label>
            <Input
              id="api-key"
              type="password"
              placeholder="Enter your API key"
              value={settings.apiKey}
              onChange={(e) => setSettings((prev) => ({ ...prev, apiKey: e.target.value }))}
              className="rounded-lg text-sm bg-background border-border/50"
            />
          </div>

          <Separator className="bg-border/30" />

          <div>
            <Label className="text-sm font-medium mb-2 block">Field Mapping</Label>
            <div className="border border-border/40 rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-accent/30 border-border/30">
                    <TableHead className="text-xs font-semibold text-muted-foreground">Source</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">CRM Field</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappings.map((mapping, idx) => (
                    <TableRow key={idx} className="border-border/20">
                      <TableCell className="text-sm font-medium capitalize">{mapping.source}</TableCell>
                      <TableCell>
                        <Input
                          value={mapping.target}
                          onChange={(e) => {
                            setSettings((prev) => {
                              const updated = [
                                ...(Array.isArray(prev.fieldMappings) && prev.fieldMappings.length > 0
                                  ? prev.fieldMappings
                                  : defaultMappings),
                              ]
                              updated[idx] = { ...updated[idx], target: e.target.value }
                              return { ...prev, fieldMappings: updated }
                            })
                          }}
                          className="h-8 rounded-lg text-sm bg-background border-border/50"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export Preferences */}
      <Card className="bg-card border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold tracking-tight">Export Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Auto-export on approval</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Automatically export items when approved
              </p>
            </div>
            <Switch
              checked={settings.autoExport}
              onCheckedChange={(v) => setSettings((prev) => ({ ...prev, autoExport: v }))}
            />
          </div>

          <Separator className="bg-border/30" />

          <div>
            <Label className="text-sm font-medium mb-3 block">Export Scope</Label>
            <div className="space-y-2">
              {[
                { value: 'contacts', label: 'Contacts only' },
                { value: 'actions', label: 'Action items only' },
                { value: 'both', label: 'Both contacts and action items' },
              ].map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all',
                    settings.exportScope === option.value
                      ? 'border-primary/40 bg-primary/5'
                      : 'border-border/40 hover:border-border/60'
                  )}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      exportScope: option.value as 'contacts' | 'actions' | 'both',
                    }))
                  }
                >
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border-2 flex items-center justify-center',
                      settings.exportScope === option.value ? 'border-primary' : 'border-muted-foreground/30'
                    )}
                  >
                    {settings.exportScope === option.value && (
                      <div className="w-2 h-2 rounded-full bg-primary" />
                    )}
                  </div>
                  <span className="text-sm">{option.label}</span>
                </label>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex items-center gap-3">
        <Button onClick={onSave} className="rounded-lg h-10 px-6 text-sm font-medium">
          Save Settings
        </Button>
        {settingsSaved && (
          <span className="text-sm text-green-400 flex items-center gap-1.5">
            <BiCheckCircle className="w-4 h-4" />
            Settings saved
          </span>
        )}
      </div>
    </div>
  )
}

// ---- Main Page Component ----
export default function Page() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'contacts' | 'actions' | 'settings'>(
    'dashboard'
  )
  const [transcript, setTranscript] = useState('')
  const [contacts, setContacts] = useState<Contact[]>([])
  const [actionItems, setActionItems] = useState<ActionItem[]>([])
  const [meetings, setMeetings] = useState<MeetingRecord[]>([])
  const [isProcessingContacts, setIsProcessingContacts] = useState(false)
  const [isProcessingActions, setIsProcessingActions] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<{
    text: string
    type: 'success' | 'error' | 'info'
  } | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortOrder, setSortOrder] = useState('priority-asc')
  const [settingsSaved, setSettingsSaved] = useState(false)

  const [settings, setSettings] = useState<CRMSettings>({
    crmType: 'hubspot',
    apiEndpoint: '',
    apiKey: '',
    fieldMappings: [
      { source: 'name', target: 'Full Name' },
      { source: 'email', target: 'Email Address' },
      { source: 'phone', target: 'Phone Number' },
      { source: 'title', target: 'Job Title' },
      { source: 'company', target: 'Company Name' },
      { source: 'region', target: 'Region' },
      { source: 'role', target: 'Contact Role' },
    ],
    autoExport: false,
    exportScope: 'both',
  })

  useEffect(() => {
    try {
      const saved = localStorage.getItem('meeting-hub-settings')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setSettings((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // Process Transcript (Contact Extraction)
  const handleProcessTranscript = useCallback(async () => {
    if (!transcript.trim()) return
    setIsProcessingContacts(true)
    setActiveAgentId(CONTACT_AGENT_ID)
    setStatusMessage(null)

    const meetingId = `m-${Date.now()}`
    setMeetings((prev) => [
      {
        id: meetingId,
        meeting_title: 'Extracting contacts...',
        meeting_date: new Date().toISOString().split('T')[0],
        total_attendees: 0,
        summary: '',
        status: 'processing',
        type: 'contacts',
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ])

    try {
      const result = await callAIAgent(transcript, CONTACT_AGENT_ID)

      if (result.success) {
        const rawResult = result?.response?.result
        let parsed = parseLLMJson(rawResult)
        if (!parsed || (parsed && parsed.success === false && parsed.data === null)) {
          if (result.raw_response) parsed = parseLLMJson(result.raw_response)
        }
        if (parsed && !Array.isArray(parsed.contacts) && parsed.result && Array.isArray(parsed.result.contacts)) {
          parsed = parsed.result
        }

        if (parsed && Array.isArray(parsed.contacts)) {
          setContacts(parsed.contacts)
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId
                ? {
                    ...m,
                    meeting_title: parsed.meeting_title ?? 'Untitled Meeting',
                    meeting_date: parsed.meeting_date ?? m.meeting_date,
                    total_attendees: parsed.total_attendees ?? parsed.contacts.length,
                    summary: parsed.summary ?? '',
                    status: 'completed' as const,
                  }
                : m
            )
          )
          setStatusMessage({
            text: `Extracted ${parsed.contacts.length} contact(s) from "${parsed.meeting_title ?? 'meeting'}".`,
            type: 'success',
          })
          setActiveTab('contacts')
        } else {
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Parse Error' } : m
            )
          )
          setStatusMessage({
            text: 'Could not parse contacts from the agent response. Try again with a different transcript.',
            type: 'error',
          })
        }
      } else {
        const errorDetail =
          result?.error ||
          result?.response?.message ||
          result?.details ||
          (typeof result?.response?.result === 'object' && result?.response?.result?.message) ||
          'An error occurred while processing the transcript.'
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
          )
        )
        setStatusMessage({
          text: typeof errorDetail === 'string' ? errorDetail : 'An error occurred while processing.',
          type: 'error',
        })
      }
    } catch (err) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
        )
      )
      setStatusMessage({
        text: err instanceof Error ? `Error: ${err.message}` : 'Network error. Check your connection.',
        type: 'error',
      })
    } finally {
      setIsProcessingContacts(false)
      setActiveAgentId(null)
    }
  }, [transcript])

  // Extract Action Items
  const handleExtractActions = useCallback(async () => {
    if (!transcript.trim()) return
    setIsProcessingActions(true)
    setActiveAgentId(ACTION_ITEM_AGENT_ID)
    setStatusMessage(null)

    const meetingId = `a-${Date.now()}`
    setMeetings((prev) => [
      {
        id: meetingId,
        meeting_title: 'Extracting action items...',
        meeting_date: new Date().toISOString().split('T')[0],
        total_attendees: 0,
        summary: '',
        status: 'processing',
        type: 'actions',
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ])

    try {
      const result = await callAIAgent(transcript, ACTION_ITEM_AGENT_ID)

      if (result.success) {
        const rawResult = result?.response?.result
        let parsed = parseLLMJson(rawResult)
        if (!parsed || (parsed && parsed.success === false && parsed.data === null)) {
          if (result.raw_response) parsed = parseLLMJson(result.raw_response)
        }
        if (parsed && !Array.isArray(parsed.action_items) && parsed.result && Array.isArray(parsed.result.action_items)) {
          parsed = parsed.result
        }

        if (parsed && Array.isArray(parsed.action_items)) {
          const itemsWithApproval = parsed.action_items.map((item: ActionItem) => ({
            ...item,
            approval: 'pending' as const,
          }))
          setActionItems(itemsWithApproval)
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId
                ? {
                    ...m,
                    meeting_title: parsed.meeting_title ?? 'Untitled Meeting',
                    total_attendees: parsed.total_items ?? parsed.action_items.length,
                    summary: parsed.summary ?? '',
                    status: 'completed' as const,
                  }
                : m
            )
          )
          setStatusMessage({
            text: `Extracted ${parsed.action_items.length} action item(s) from "${parsed.meeting_title ?? 'meeting'}".`,
            type: 'success',
          })
          setActiveTab('actions')
        } else {
          setMeetings((prev) =>
            prev.map((m) =>
              m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Parse Error' } : m
            )
          )
          setStatusMessage({
            text: 'Could not parse action items. Try again with a different transcript.',
            type: 'error',
          })
        }
      } else {
        const errorDetail =
          result?.error ||
          result?.response?.message ||
          result?.details ||
          (typeof result?.response?.result === 'object' && result?.response?.result?.message) ||
          'An error occurred while extracting action items.'
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
          )
        )
        setStatusMessage({
          text: typeof errorDetail === 'string' ? errorDetail : 'An error occurred.',
          type: 'error',
        })
      }
    } catch (err) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId ? { ...m, status: 'error' as const, meeting_title: 'Error' } : m
        )
      )
      setStatusMessage({
        text: err instanceof Error ? `Error: ${err.message}` : 'Network error. Check your connection.',
        type: 'error',
      })
    } finally {
      setIsProcessingActions(false)
      setActiveAgentId(null)
    }
  }, [transcript])

  // Handlers
  const handleCopyContact = useCallback(async (contact: Contact, index: number) => {
    const text = `${contact.name ?? ''}\n${contact.email ?? ''}\n${contact.phone ?? ''}\n${contact.title ?? ''} at ${contact.company ?? ''}\nRegion: ${contact.region ?? ''}\nRole: ${contact.role ?? ''}`
    const success = await copyToClipboard(text)
    if (success) {
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    }
  }, [])

  const handleCopyAllContacts = useCallback(async () => {
    const text = contacts
      .map(
        (c) =>
          `${c.name ?? ''} | ${c.email ?? ''} | ${c.phone ?? ''} | ${c.title ?? ''} | ${c.company ?? ''} | ${c.region ?? ''} | ${c.role ?? ''}`
      )
      .join('\n')
    const success = await copyToClipboard(text)
    if (success) {
      setStatusMessage({ text: `Copied ${contacts.length} contacts to clipboard.`, type: 'success' })
    }
  }, [contacts])

  const handleExportCRM = useCallback(() => {
    setStatusMessage({
      text: 'CRM export initiated. Configure your CRM settings in the Settings tab.',
      type: 'info',
    })
  }, [])

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        const reader = new FileReader()
        reader.onload = (ev) => {
          const text = ev.target?.result
          if (typeof text === 'string') setTranscript(text)
        }
        reader.readAsText(file)
      }
    },
    [setTranscript]
  )

  const handleBulkApprove = useCallback(() => {
    setActionItems((prev) => prev.map((item) => ({ ...item, approval: 'approved' as const })))
    setStatusMessage({ text: 'All action items approved.', type: 'success' })
  }, [])

  const handleBulkReject = useCallback(() => {
    setActionItems((prev) => prev.map((item) => ({ ...item, approval: 'rejected' as const })))
    setStatusMessage({ text: 'All action items rejected.', type: 'success' })
  }, [])

  const handleSaveSettings = useCallback(() => {
    try {
      localStorage.setItem('meeting-hub-settings', JSON.stringify(settings))
      setSettingsSaved(true)
      setTimeout(() => setSettingsSaved(false), 3000)
    } catch {
      setStatusMessage({ text: 'Failed to save settings.', type: 'error' })
    }
  }, [settings])

  const navItems = [
    {
      key: 'dashboard' as const,
      icon: <HiOutlineDocumentText className="w-5 h-5" />,
      label: 'Dashboard',
    },
    {
      key: 'actions' as const,
      icon: <HiOutlineClipboardDocumentList className="w-5 h-5" />,
      label: 'Action Items',
      badge: actionItems.length,
    },
    {
      key: 'contacts' as const,
      icon: <HiOutlineUsers className="w-5 h-5" />,
      label: 'Contacts',
      badge: contacts.length,
    },
    { key: 'settings' as const, icon: <HiOutlineCog6Tooth className="w-5 h-5" />, label: 'Settings' },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-background">
        {/* Header */}
        <header className="h-14 flex items-center justify-between px-4 sm:px-6 border-b border-border/40 bg-card/80 backdrop-blur-sm sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/20 flex items-center justify-center">
              <HiOutlineBolt className="w-4 h-4 text-primary" />
            </div>
            <h1
              className="text-base font-semibold tracking-tight hidden sm:block"
              style={{ letterSpacing: '-0.01em' }}
            >
              Meeting Intelligence Hub
            </h1>
            <h1
              className="text-base font-semibold tracking-tight sm:hidden"
              style={{ letterSpacing: '-0.01em' }}
            >
              Meeting Hub
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs border-border/40 text-muted-foreground">
              {actionItems.length} items
            </Badge>
            <Badge variant="outline" className="text-xs border-border/40 text-muted-foreground">
              {contacts.length} contacts
            </Badge>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <aside className="w-56 flex-shrink-0 border-r border-border/40 bg-card/50 hidden md:flex flex-col">
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => (
                <NavItem
                  key={item.key}
                  icon={item.icon}
                  label={item.label}
                  active={activeTab === item.key}
                  onClick={() => setActiveTab(item.key)}
                  badge={item.badge}
                />
              ))}
            </nav>
            <div className="p-3 border-t border-border/30">
              <p className="text-xs text-muted-foreground/40 text-center">Powered by AI Agents</p>
            </div>
          </aside>

          {/* Mobile Bottom Nav */}
          <div className="fixed bottom-0 left-0 right-0 z-30 flex md:hidden bg-card/90 backdrop-blur-sm border-t border-border/40">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={cn(
                  'flex-1 flex flex-col items-center gap-0.5 py-2 text-xs transition-colors',
                  activeTab === item.key ? 'text-primary font-medium' : 'text-muted-foreground'
                )}
              >
                {item.icon}
                <span>{item.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-20 md:pb-6">
            {statusMessage && (
              <StatusBanner
                message={statusMessage.text}
                type={statusMessage.type}
                onDismiss={() => setStatusMessage(null)}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardScreen
                transcript={transcript}
                setTranscript={setTranscript}
                isProcessingContacts={isProcessingContacts}
                isProcessingActions={isProcessingActions}
                onProcessTranscript={handleProcessTranscript}
                onExtractActions={handleExtractActions}
                meetings={meetings}
                onFileUpload={handleFileUpload}
                activeAgentId={activeAgentId}
              />
            )}

            {activeTab === 'contacts' && (
              <ContactsScreen
                contacts={contacts}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                copiedIndex={copiedIndex}
                onCopyContact={handleCopyContact}
                onCopyAll={handleCopyAllContacts}
                onExportCRM={handleExportCRM}
              />
            )}

            {activeTab === 'actions' && (
              <ActionItemsScreen
                actionItems={actionItems}
                setActionItems={setActionItems}
                filterStatus={filterStatus}
                setFilterStatus={setFilterStatus}
                sortOrder={sortOrder}
                setSortOrder={setSortOrder}
                onBulkApprove={handleBulkApprove}
                onBulkReject={handleBulkReject}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsScreen
                settings={settings}
                setSettings={setSettings}
                onSave={handleSaveSettings}
                settingsSaved={settingsSaved}
              />
            )}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
