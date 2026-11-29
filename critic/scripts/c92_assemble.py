# Critic run 92: puts the report's parts (critic/c92_parts) together into critic/CRITIC_REPORT.md.
# Usage: python critic/scripts/c92_assemble.py <time of end> <what was done with the c85 scenario> <what was stopped and removed>
import io, sys
D = 'critic/c92_parts/'
s = ''.join(io.open(D + n, encoding='utf-8', newline='').read() for n in ('1_head.md', '2_verdict.md', '3_scores.md', '4_blocking.md', '5_tail.md'))
for k, v in (('@@END@@', sys.argv[1]), ('@@C85@@', sys.argv[2]), ('@@CLEAN@@', sys.argv[3])):
    s = s.replace(k, v)
assert '@@' not in s
io.open('critic/CRITIC_REPORT.md', 'w', encoding='utf-8', newline='\n').write(s.replace('\r\n', '\n'))
print(len(s), 'chars,', s.count('\n'), 'lines')
