// Tiling rock (colour + height) and forest-canopy textures.  gcc -O3 -march=native -ffast-math tiles.c -o tiles -lm && ./tiles <out dir>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
static uint8_t P[512]; static float R1[256];
static void seed(uint32_t s){uint8_t p[256];for(int i=0;i<256;i++)p[i]=i;for(int i=255;i>0;i--){s=s*1664525u+1013904223u;int j=(s>>16)%(i+1);uint8_t t=p[i];p[i]=p[j];p[j]=t;}for(int i=0;i<512;i++)P[i]=p[i&255];for(int i=0;i<256;i++){s=s*1664525u+1013904223u;R1[i]=(s>>8)/16777216.f;}}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);} static inline float lerp(float a,float b,float t){return a+(b-a)*t;}
static inline int md(int a,int n){a%=n;return a<0?a+n:a;}
static float gr(int h,float x,float y){float a=R1[h]*6.2831853f;return cosf(a)*x+sinf(a)*y;}
static float pn(float x,float y,int n,int o){int X=floorf(x),Y=floorf(y);x-=X;y-=Y;float u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10);
#define HH(i,j) P[(P[md(X+i,n)&255]+md(Y+j,n)*7+o*31)&255]
 return 1.5f*lerp(lerp(gr(HH(0,0),x,y),gr(HH(1,0),x-1,y),u),lerp(gr(HH(0,1),x,y-1),gr(HH(1,1),x-1,y-1),u),v);}
static float fb(float u,float v,int n,int o,int k){float s=0,a=.5;for(int i=0;i<k;i++){s+=a*pn(u*n,v*n,n,o+i);a*=.5f;n*=2;}return s;}
static void wo(float u,float v,int n,int o,float*f1,float*f2,int*id){float x=u*n,y=v*n;int X=floorf(x),Y=floorf(y);*f1=*f2=9;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){int h=HH(i,j);float dx=X+i+R1[h]-x,dy=Y+j+R1[(h+91)&255]-y,d=sqrtf(dx*dx+dy*dy);if(d<*f1){*f2=*f1;*f1=d;*id=h;}else if(d<*f2)*f2=d;}}
int main(int c,char**a){seed(5);char p[300];int N=1024;float*o=malloc(N*N*16);
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){float u=(x+.5f)/N,v=(y+.5f)/N,wu=u+.035f*fb(u,v,4,3,4),wv=v+.035f*fb(u,v,4,9,4),f1,f2,g1,g2;int id,i2;
  wo(wu,wv,5,1,&f1,&f2,&id);float crack=ss(.0f,.05f,f2-f1),face=R1[id];wo(wu,wv,17,2,&g1,&g2,&i2);float c2=ss(0,.09f,g2-g1),f2_=R1[i2];
  float tilt=(R1[(id+7)&255]-.5f)*(u*5-floorf(u*5))+(R1[(id+77)&255]-.5f)*(v*5-floorf(v*5));float big=fb(u,v,3,20,5),gr1=fb(u,v,90,30,2),med=fb(u,v,14,40,5),pit=ss(.33f,.5f,fb(u,v,60,50,2));
  float ridg=1-fabsf(fb(wu,wv,7,60,5))*2.2f;float h=.5f+.16f*(face-.5f)*crack+.28f*big+.16f*med+.07f*ridg+.05f*gr1-.13f*(1-crack)*ss(-.1f,.25f,big+.1f)-.035f*(1-c2)*ss(.0f,.3f,med+.1f)-.05f*pit;
  float k=.92f+.55f*big+.42f*med+.30f*gr1+.16f*(face-.5f)+.05f*(f2_-.5f);k*=lerp(.62f,1,crack*.7f+.3f)*lerp(.9f,1,c2);k*=1-.35f*pit;float iron=ss(.05f,.4f,fb(u,v,5,70,5)),lic=ss(.17f,.3f,fb(u,v,11,80,5))*ss(-.1f,.1f,fb(u,v,60,90,3)),dk=ss(.12f,.34f,fb(u,v,8,100,5));
  float r=.60f*k,g=.585f*k,b=.555f*k;r*=1+.04f*iron;b*=1-.08f*iron;r=lerp(r,.74f,lic*.5f);g=lerp(g,.75f,lic*.5f);b=lerp(b,.64f,lic*.5f);float d=1-.38f*dk;float*q=o+(y*N+x)*4;q[0]=cl(r*d,0,1);q[1]=cl(g*d,0,1);q[2]=cl(b*d,0,1);q[3]=h;}
 sprintf(p,"%s/rock.f32",a[1]);FILE*f=fopen(p,"wb");fwrite(o,16,N*N,f);fclose(f);
 // canopy from above: packed crowns, sun from the upper left (matches the scene sun closely enough at 100 m and more)
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){float u=(x+.5f)/N,v=(y+.5f)/N,f1,f2;int id,i2;wo(u+.004f*fb(u,v,40,1,2),v+.004f*fb(u,v,40,2,2),26,3,&f1,&f2,&id);float R=.55f+.35f*R1[(id+3)&255],r=f1/R,e=.002f,g1,g2,k1,k2;wo(u-e,v-e*1.2f,26,3,&g1,&g2,&i2);wo(u+e,v+e*1.2f,26,3,&k1,&k2,&i2);
  float side=cl((k1-g1)*2.6f,-1,1),lv=fb(u,v,120,5,3),gap=ss(.75f,1.15f,r);float l=(.72f+.45f*side)*(1-.55f*r*r*.6f)*(1+.9f*lv);l=lerp(l,.16f,gap);float t=R1[(id+40)&255],br=.8f+.45f*R1[(id+120)&255];float*q=o+(y*N+x)*4;q[0]=cl(lerp(.20f,.36f,t)*l*br,0,1);q[1]=cl(lerp(.32f,.42f,t)*l*br,0,1);q[2]=cl(lerp(.14f,.16f,t)*l*br,0,1);q[3]=1;}
 sprintf(p,"%s/canopy.f32",a[1]);f=fopen(p,"wb");fwrite(o,16,N*N,f);fclose(f);return 0;}
