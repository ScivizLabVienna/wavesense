/* Original host-testable RX metadata kernel; not firmware. C11, aligned blocks only. */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <inttypes.h>

enum { UNKNOWN=256, D=64, L=1176, N=4096 };
#define LOW UINT32_C(0x0007fdff)
#define HIGH UINT32_C(0x00080200)
#define TRANS UINT32_C(0x00040100)
#define ONE UINT32_C(0x00000401)
/* For either 10-bit lane, a rail has adjacent XOR pattern 100000000.
 * Guard each 9-bit lane before subtracting 1, preventing interlane borrow. */
static inline unsigned rail(uint32_t w) {
    uint32_t v=((w^(w>>1))^TRANS)&LOW;
    return (((v|HIGH)-ONE)&HIGH)!=HIGH;
}
static unsigned scalar_rail(uint32_t w) {
    unsigned q=w&1023u, i=(w>>10)&1023u;
    return q==511||q==512||i==511||i==512;
}
static uint32_t rng=6121106u;
static uint32_t rnd(void) { rng=rng*1664525u+1013904223u; return rng; }
static uint32_t pack(unsigned c,unsigned i,unsigned q) {
    return ((rnd()&15u)<<28)|(c<<20)|(i<<10)|q;
}
static unsigned certified(unsigned c) { return c==21||c==53||c==79; }
typedef struct { uint32_t a,o,bad; } Summary;
static Summary reduce(const uint32_t *p, unsigned n) {
    Summary s={UINT32_MAX,0,0};
    for(unsigned k=0;k<n;k++) {
        uint32_t w=p[k]; s.a&=w; s.o|=w; s.bad|=rail(w);
    }
    return s;
}
static unsigned finish(Summary s) {
    unsigned c=(s.o>>20)&255u;
    return !s.bad && !((s.a^s.o)&UINT32_C(0x0ff00000)) && certified(c)?c:UNKNOWN;
}
typedef struct { uint64_t next; uint16_t tail[19]; unsigned cursor,run,prev,started; } Gate;
static void reset(Gate *g) {
    memset(g,0,sizeof *g); g->prev=UNKNOWN;
    for(unsigned k=0;k<19;k++)g->tail[k]=UNKNOWN;
}
/* Caller supplies complete grid-aligned blocks; any invalid/missing word must
 * set all_present=0 (conservative for oldest tail). Use new Gate per epoch.
 * Return -1 on invalid index or rollback, without changing state. */
static int feed(Gate *g,uint64_t first,const uint32_t *p,unsigned all_present,unsigned force) {
    if(first%64 || first>UINT64_MAX-64 || (g->started && first<g->next))return -1;
    if(force||!g->started||first!=g->next)reset(g);
    unsigned c=UNKNOWN,t=UNKNOWN;
    if(all_present) {
        Summary a=reduce(p,40),b=reduce(p+40,24);
        t=finish(b); a.a&=b.a; a.o|=b.o; a.bad|=b.bad; c=finish(a);
    }
    g->run=c==UNKNOWN?0:c==g->prev?(g->run<19?g->run+1:19):1;
    g->prev=c;
    unsigned out=g->run>=18 && g->tail[(g->cursor+1)%19]==c?c:UNKNOWN;
    g->tail[g->cursor]=(uint16_t)t; g->cursor=(g->cursor+1)%19;
    g->next=first+64;g->started=1;return (int)out;
}
int main(void) {
    uint64_t rail_checks=0,outputs=0,accepts=0,false_accept=0,false_reject=0;
    for(unsigned i=0;i<1024;i++)for(unsigned q=0;q<1024;q++) {
        uint32_t w=pack(rnd()&255u,i,q); assert(rail(w)==scalar_rail(w));rail_checks++;
    }
    const uint64_t base=UINT64_C(1)<<54;
    uint32_t w[N]; unsigned present[N/D];
    for(unsigned trial=0;trial<512;trial++) {
        Gate g;reset(&g);unsigned start=0;
        for(unsigned j=0;j<N;j++) { unsigned i=(rnd()>>16)%1022u,q=(rnd()>>16)%1022u;
            i+=i>=511?2:0;q+=q>=511?2:0;w[j]=pack(53,i,q); }
        for(unsigned j=0;j<N/D;j++)present[j]=1;
        unsigned phase=trial%64,k=1536+phase,kind=trial/64;
        if(kind==0)w[k]=pack(21,0,0);
        if(kind==1)w[k]=pack(53,511,0);
        if(kind==2)w[k]=pack(53,512,0);
        if(kind==3)w[k]=pack(53,0,511);
        if(kind==4)w[k]=pack(53,0,512);
        if(kind==5)present[k/D]=0;
        if(kind==6)for(unsigned j=k;j<k+128;j++)w[j]=pack(99,0,0);
        for(unsigned j=0;j<N;j+=D) {
            if(kind==7&&j==1536)continue; /* implicit gap, no force flag */
            if(kind==7&&j==1600)start=j;
            unsigned force=(kind==7&&j==2560);if(force)start=j;
            int got=feed(&g,base+j,w+j,present[j/D],force);assert(got>=0);
            unsigned end=j+D,truth=UNKNOWN;
            if(end>=start+L) {
                unsigned c=(w[end-1]>>20)&255u;truth=certified(c)?c:UNKNOWN;
                for(unsigned z=end-L;z<end;z++)if(!present[z/D]||scalar_rail(w[z])||((w[z]>>20)&255u)!=c)truth=UNKNOWN;
            }
            outputs++;accepts+=got!=UNKNOWN;
            false_accept+=got!=UNKNOWN&&(unsigned)got!=truth;
            false_reject+=truth!=UNKNOWN&&(unsigned)got!=truth;
            assert((unsigned)got==truth);
        }
        assert(feed(&g,base,w,1,0)==-1);assert(feed(&g,base+N+1,w,1,0)==-1);
        assert(feed(&g,UINT64_MAX-63,w,1,0)==-1);
    }
    printf("seed=6121106 rail_checks=%" PRIu64 " outputs=%" PRIu64 " accepts=%" PRIu64 " false_accept=%" PRIu64 " false_reject=%" PRIu64 " state_bytes=%zu\n",rail_checks,outputs,accepts,false_accept,false_reject,sizeof(Gate));
    return 0;
}
