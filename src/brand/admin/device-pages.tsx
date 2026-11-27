import { useState } from 'react'
import { Download, ListFilter, MonitorSmartphone, ScrollText, Trash2 } from 'lucide-react'

import { Badge, Button, Tabs } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { useDelete } from './list-actions'
import { agentDevices, agentEvents, type AgentDevice } from './seed'

/* -----------------------------------------------------------------------------
   Devices > MFA agents (the live "MFA Agents Dashboard", read 26 Nov 2026): Devices and Audit, each with a Download.
   The live tenant had no agents, so the columns are inferred from what an agent reports.
   -------------------------------------------------------------------------- */

type AgentTab = 'devices' | 'audit'
type StatusFilter = 'all' | 'online' | 'offline'

export function MfaAgentsPage() {
  const store = useBrand()
  const [tab, setTab] = useState<AgentTab>('devices')
  const [status, setStatus] = useState<StatusFilter>('all')
  const devices = agentDevices.use()
  const events = agentEvents.use()
  const del = useDelete(agentDevices, (d) => d.host, 'device')

  const download = (what: string) => store.showToast(`${what} downloaded as CSV.`)
  const head = (
    <>
      <PageHead title="MFA agents" caption="Monitor and manage your MFA agent deployments and audit logs" />
      <Tabs
        className="bx-tabs--line badm__tabs"
        name="MFA agents"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'devices', label: 'Devices' },
          { value: 'audit', label: 'Audit' },
        ]}
      />
    </>
  )

  if (tab === 'audit')
    return (
      <AdminList
        key="audit"
        head={head}
        table="mfa-agent-audit"
        title="MFA agents"
        rows={events}
        noun="events"
        name={(e) => e.event}
        search={{ placeholder: 'Filter events', text: (e) => `${e.event} ${e.host} ${e.user}` }}
        columns={[
          { id: 'event', label: 'Event', sort: (a, b) => a.event.localeCompare(b.event), cell: (e) => e.event },
          { id: 'host', label: 'Device', muted: true, cell: (e) => e.host },
          { id: 'user', label: 'User', muted: true, cell: (e) => e.user },
          { id: 'created', label: 'Created at', muted: true, cell: (e) => e.created },
        ]}
        barRight={
          <Button variant="secondary" icon={Download} onClick={() => download('Audit records')}>
            Download
          </Button>
        }
        empty={{ icon: ScrollText, title: 'No audit records found' }}
      />
    )

  const shown = devices.filter((d) => status === 'all' || (status === 'online') === d.online)
  return (
    <AdminList<AgentDevice>
      key="devices"
      head={head}
      table="mfa-agent-devices"
      title="MFA agents"
      rows={shown}
      noun="devices"
      name={(d) => d.host}
      search={{ placeholder: 'Filter devices', text: (d) => `${d.host} ${d.user} ${d.os}` }}
      filters={{
        set: status !== 'all',
        clear: () => setStatus('all'),
        controls: (
          <span className={`btoolbar__filter bbar__filter ${status !== 'all' ? 'is-set' : ''}`}>
            <Picker
              label="Filter by status"
              size="md"
              icon={ListFilter}
              prefix="Status"
              value={status}
              options={[
                { value: 'all', label: 'All' },
                { value: 'online', label: 'Online' },
                { value: 'offline', label: 'Offline' },
              ]}
              onChange={(v) => setStatus(v as StatusFilter)}
            />
          </span>
        ),
      }}
      columns={[
        { id: 'host', label: 'Device', sort: (a, b) => a.host.localeCompare(b.host), cell: (d) => <span className="badm__mono">{d.host}</span> },
        { id: 'user', label: 'User', muted: true, cell: (d) => d.user },
        { id: 'os', label: 'Operating system', muted: true, cell: (d) => d.os },
        { id: 'version', label: 'Agent version', muted: true, cell: (d) => d.version },
        { id: 'status', label: 'Status', cell: (d) => <Badge tone={d.online ? 'positive' : 'neutral'}>{d.online ? 'Online' : 'Offline'}</Badge> },
        { id: 'updated', label: 'Last updated', muted: true, cell: (d) => d.updated },
      ]}
      menu={() => [{ id: 'delete', label: 'Remove device', icon: Trash2, danger: true }]}
      onMenu={(d) => del.ask(d)}
      barRight={
        <Button variant="secondary" icon={Download} onClick={() => download('Devices')}>
          Download
        </Button>
      }
      empty={{ icon: MonitorSmartphone, title: 'No registered devices found' }}
    >
      {del.dialog}
    </AdminList>
  )
}
