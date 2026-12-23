import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Team = { name: string; members: string[] };

export default function Teams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getJson<{ teams: Team[] }>('/api/teams')
      .then((data) => setTeams(data.teams))
      .catch(() => setError('Unable to load teams'));
  }, []);

  return (
    <CapabilityCard title="Teams" description="Manage teams and members.">
      {error ? <p role="alert">{error}</p> : teams === null ? <p role="status">Loading teams...</p> :
        teams.length === 0 ? <p>No teams available.</p> :
          <ul className="list-group">{teams.map((team, index) => <li className="list-group-item" key={index}>{team.name} ({team.members?.length ?? 0} members)</li>)}</ul>}
    </CapabilityCard>
  );
}
